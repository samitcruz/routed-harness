import type { Model } from "@earendil-works/pi-ai";
import type {
	ExtensionContext,
	ModelRoute,
	ModelRouteRequest,
} from "@earendil-works/pi-coding-agent";
import type { ModelsConfig, TierRef } from "../config.js";
import { createEngine, type TierName } from "../engines/index.js";
import {
	decideEconomics,
	loadPricingConfig,
	modelKey,
} from "../economics/estimate.js";
import { observe } from "../observe.js";
import type { DecisionRecord } from "../observability/trace.js";
import { enforcePolicy, loadPolicyConfig } from "../policy/enforce.js";
import {
	afterDispatch,
	emptySignals,
	recordRouteReason,
	type SignalBag,
} from "../signals/history.js";

export type RouterState = {
	decisionCount: number;
	lastDispatch?: { provider: string; id: string; thinkingLevel: string };
	lastTier?: TierName;
	phase?: "plan" | "build";
	signals: SignalBag;
};

function resolveTier(
	ctx: ExtensionContext,
	ref: TierRef,
	label: string,
): Model<any> {
	const model = ctx.modelRegistry.find(ref.provider, ref.id);
	if (!model) {
		throw new Error(
			`Routed Harness: ${label} tier ${ref.provider}/${ref.id} not in catalog (check credentials / config/models.json)`,
		);
	}
	return model;
}

function thinkingFor(
	request: ModelRouteRequest,
	fallback: string,
): string {
	const level = request.thinkingLevel;
	if (!level || level === "off") return fallback;
	return level;
}

/**
 * observe → engine.recommend → policy.enforce → economics → dispatch → trace
 */
export async function runPipeline(
	request: ModelRouteRequest,
	ctx: ExtensionContext,
	config: ModelsConfig,
	stateIn: RouterState | undefined,
): Promise<{
	route: ModelRoute<RouterState>;
	record: DecisionRecord;
	state: RouterState;
}> {
	const prevSignals = stateIn?.signals ?? emptySignals();
	const signalsAfterReason = recordRouteReason(prevSignals, request.reason);

	const state: RouterState = {
		decisionCount: (stateIn?.decisionCount ?? 0) + 1,
		lastDispatch: stateIn?.lastDispatch,
		lastTier: stateIn?.lastTier,
		phase: stateIn?.phase,
		signals: signalsAfterReason,
	};

	const observed = observe(request, ctx, config, {
		planPhase: state.phase === "plan",
		exec: state.signals,
	});
	const engine = createEngine(process.env.ROUTED_ENGINE, ctx);
	const recommendation = await engine.recommend({
		reason: observed.reason,
		recentText: observed.recentText,
		touchedPaths: observed.touchedPaths,
		previousTier: observed.previous?.tier ?? state.lastTier,
		previousThinking:
			observed.previous?.thinkingLevel ?? state.lastDispatch?.thinkingLevel,
		requestThinkingLevel: request.thinkingLevel,
		toolErrorStreak: state.signals.toolErrorStreak,
		retryCount: state.signals.retryCount,
		dwellOnTier: state.signals.dwellOnTier,
	});

	const policyConfig = loadPolicyConfig();
	const policy = enforcePolicy(
		{
			reason: observed.reason,
			recommendedTier: recommendation.tier,
			recommendedThinking: recommendation.thinkingLevel,
			touchedPaths: observed.touchedPaths,
			previousTier: observed.previous?.tier ?? state.lastTier,
			previousThinking:
				observed.previous?.thinkingLevel ?? state.lastDispatch?.thinkingLevel,
			planPhase: observed.planPhase,
			toolErrorStreak: state.signals.toolErrorStreak,
			retryCount: state.signals.retryCount,
			dwellOnTier: state.signals.dwellOnTier,
			cooldownRemaining: state.signals.cooldownRemaining,
		},
		policyConfig,
	);

	const candidateRef =
		policy.tier === "cheap" ? config.tiers.cheap : config.tiers.strong;
	const candidate = resolveTier(ctx, candidateRef, policy.tier);
	const candidateKey = modelKey(candidate.provider, candidate.id);

	const stickyModel = request.failed?.model ?? request.previous?.model;
	const currentKey = stickyModel
		? modelKey(stickyModel.provider, stickyModel.id)
		: state.lastDispatch
			? modelKey(state.lastDispatch.provider, state.lastDispatch.id)
			: undefined;

	const pricing = loadPricingConfig();
	const economics = decideEconomics({
		forceStay: policy.forceStay,
		currentKey,
		candidateKey,
		prefixTokens: observed.prefixTokens,
		cacheWarm: observed.cacheWarm,
		pricing,
	});

	let physical: Model<any>;
	let thinkingLevel: string;

	const economicsMayVeto =
		policy.decision === "allow" &&
		!policy.forceStay &&
		!policy.signalDriven &&
		(economics.action === "stay" || economics.action === "force_stay");

	if (policy.forceStay && stickyModel) {
		physical = stickyModel;
		thinkingLevel = policy.thinkingLevel;
	} else if (economicsMayVeto && stickyModel) {
		physical = stickyModel;
		thinkingLevel =
			request.previous?.thinkingLevel ??
			thinkingFor(request, policy.thinkingLevel);
	} else if (economicsMayVeto && state.lastDispatch) {
		physical = resolveTier(
			ctx,
			{
				provider: state.lastDispatch.provider,
				id: state.lastDispatch.id,
			},
			"stay",
		);
		thinkingLevel = state.lastDispatch.thinkingLevel;
	} else {
		physical = candidate;
		thinkingLevel = policy.thinkingLevel;
	}

	const dispatch = {
		provider: physical.provider,
		id: physical.id,
		thinkingLevel,
	};

	const nextTier: TierName =
		physical.provider === config.tiers.cheap.provider &&
		physical.id === config.tiers.cheap.id
			? "cheap"
			: "strong";

	const prevTier = state.lastTier;
	state.lastDispatch = dispatch;
	state.lastTier = nextTier;
	state.signals = afterDispatch(state.signals, {
		prevTier,
		nextTier,
		signalDriven: policy.signalDriven,
		cooldownTurns: policyConfig.signal_switch_cooldown_turns,
	});

	const record: DecisionRecord = {
		ts: new Date().toISOString(),
		virtual: {
			provider: config.virtual.provider,
			id: config.virtual.id,
			thinkingLevel: request.thinkingLevel,
		},
		reason: request.reason,
		engine: { id: engine.id, reason: recommendation.reason },
		policy: { ruleId: policy.ruleId, decision: policy.decision },
		economics: {
			action: economics.action,
			stayEstimate: economics.stayEstimate,
			switchEstimate: economics.switchEstimate,
		},
		dispatch,
		selectionVsDispatch: {
			selection: `${config.virtual.provider}/${config.virtual.id}:${request.thinkingLevel ?? "off"}`,
			dispatch: `${dispatch.provider}/${dispatch.id}:${dispatch.thinkingLevel}`,
		},
		signals: {
			toolErrorStreak: observed.exec.toolErrorStreak,
			retryCount: observed.exec.retryCount,
			dwellOnTier: observed.exec.dwellOnTier,
			cooldownRemaining: observed.exec.cooldownRemaining,
		},
	};

	return {
		route: {
			model: physical,
			thinkingLevel: thinkingLevel as ModelRoute<RouterState>["thinkingLevel"],
			state,
		},
		record,
		state,
	};
}
