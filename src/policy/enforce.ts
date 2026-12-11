import type { TierName } from "../engines/types.js";
import { loadPolicyConfig } from "./load.js";
import type { PolicyConfig, PolicyDecision, PolicyInput } from "./types.js";

const THINKING_RANK: Record<string, number> = {
	off: 0,
	minimal: 1,
	low: 2,
	medium: 3,
	high: 4,
	xhigh: 5,
};

const TIER_RANK: Record<TierName, number> = { cheap: 0, strong: 1 };

export function thinkingAtLeast(level: string | undefined, min: string): boolean {
	const a = THINKING_RANK[(level ?? "off").toLowerCase()] ?? 0;
	const b = THINKING_RANK[min.toLowerCase()] ?? 4;
	return a >= b;
}

/** Glob-ish match for sensitive path patterns (double-star auth/payments/crypto). */
export function pathMatchesGlob(path: string, glob: string): boolean {
	const normalized = path.replace(/\\/g, "/");
	const body = glob
		.replace(/\\/g, "/")
		.replace(/\*\*/g, "§§")
		.replace(/\*/g, "[^/]*")
		.replace(/§§/g, ".*");
	return new RegExp(`^${body}$`, "i").test(normalized) ||
		new RegExp(body, "i").test(normalized);
}

export function hasSensitivePath(
	paths: string[],
	globs: string[],
): boolean {
	return paths.some((p) => globs.some((g) => pathMatchesGlob(p, g)));
}

function clampTier(tier: TierName, allowed: TierName[]): TierName {
	if (allowed.includes(tier)) return tier;
	if (allowed.includes("strong")) return "strong";
	return allowed[0] ?? "strong";
}

function maxTier(a: TierName, b: TierName): TierName {
	return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

/**
 * Independent policy enforcement. Always returns a real ruleId (never passthrough).
 * Order: allowed pool → sticky thinking → sensitive floor → signal step-up → signal step-down.
 */
export function enforcePolicy(
	input: PolicyInput,
	config: PolicyConfig = loadPolicyConfig(),
): PolicyDecision {
	let tier = clampTier(input.recommendedTier, config.allowed_tiers);
	let ruleId = "engine_ok";
	let decision: PolicyDecision["decision"] = "allow";
	let forceStay = false;
	let signalDriven = false;
	let thinkingLevel = input.recommendedThinking;

	if (tier !== input.recommendedTier) {
		ruleId = "allowed_pool";
		decision = "clamp";
	}

	const stickyReasons = input.reason === "continuation" || input.reason === "retry";
	const stickyThinking = thinkingAtLeast(
		input.previousThinking,
		config.sticky_continuation_min_thinking,
	);
	if (stickyReasons && (stickyThinking || input.planPhase) && input.previousTier) {
		return {
			ruleId: "no_switch_continuation_thinking",
			decision: "force_stay",
			tier: input.previousTier,
			thinkingLevel: input.previousThinking ?? thinkingLevel,
			forceStay: true,
			signalDriven: false,
		};
	}

	if (
		hasSensitivePath(input.touchedPaths, config.sensitive_path_globs) &&
		config.minimum_tier_on_sensitive
	) {
		const floor = config.minimum_tier_on_sensitive;
		const lifted = maxTier(tier, floor);
		if (lifted !== tier || ruleId === "engine_ok") {
			tier = lifted;
			ruleId = "floor_sensitive_path_strong";
			decision = "lift";
		} else {
			tier = lifted;
		}
	}

	const cooldown = input.cooldownRemaining ?? 0;
	const toolErrors = input.toolErrorStreak ?? 0;
	const retries = input.retryCount ?? 0;
	const dwell = input.dwellOnTier ?? 0;
	const canSignalSwitch = cooldown <= 0;

	// Step-up: tool errors or retries → strong (cooldown blocks; dwell not required).
	if (canSignalSwitch && toolErrors >= config.tool_error_streak_step_up) {
		const lifted = maxTier(tier, "strong");
		if (lifted !== tier || tier === "strong") {
			tier = lifted;
			ruleId = "step_up_on_tool_errors";
			decision = "lift";
			signalDriven = true;
			thinkingLevel =
				thinkingAtLeast(thinkingLevel, "medium") ? thinkingLevel : "medium";
		}
	} else if (canSignalSwitch && retries >= config.retry_step_up) {
		const lifted = maxTier(tier, "strong");
		tier = lifted;
		ruleId = "step_up_on_retry";
		decision = "lift";
		signalDriven = true;
		thinkingLevel =
			thinkingAtLeast(thinkingLevel, "medium") ? thinkingLevel : "medium";
	} else if (
		canSignalSwitch &&
		dwell >= config.min_dwell_before_signal_switch &&
		toolErrors === 0 &&
		retries === 0 &&
		input.recommendedTier === "cheap" &&
		input.previousTier === "strong" &&
		(input.reason === "continuation" || input.reason === "user") &&
		ruleId !== "floor_sensitive_path_strong"
	) {
		// Step-down on stable: engine advised cheap after dwelling on strong.
		tier = "cheap";
		ruleId = "step_down_on_stable";
		decision = "step_down";
		signalDriven = true;
		thinkingLevel = "low";
	}

	return {
		ruleId,
		decision,
		tier,
		thinkingLevel,
		forceStay,
		signalDriven,
	};
}

export { loadPolicyConfig };
export type { PolicyConfig, PolicyDecision, PolicyInput };
