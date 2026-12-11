/**
 * Routed Harness — Phase 6 extension.
 * Load: `pi -e ./src/index.ts --model copperline/auto`
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerRouteCommand } from "./commands/route.js";
import { loadModelsConfig } from "./config.js";
import { writeBoot, writeDecision } from "./observability/trace.js";
import { runPipeline, type RouterState } from "./route/pipeline.js";
import { emptySignals } from "./signals/history.js";
import { registerSubtaskTool } from "./subtask/tool.js";

export default function (pi: ExtensionAPI) {
	const config = loadModelsConfig(process.env.ROUTED_HARNESS_MODELS);
	let lastState: RouterState | undefined;
	/** Tool-hook streak kept outside Pi-restored route state so it survives request.state. */
	let liveToolErrorStreak = 0;
	let lastCwd: string | undefined;
	let booted = false;

	const bootOnce = (cwd?: string) => {
		if (booted) return;
		booted = true;
		lastCwd = cwd ?? lastCwd;
		writeBoot(pi, {
			phase: 6,
			engine: process.env.ROUTED_ENGINE ?? "heuristic",
			virtual: `${config.virtual.provider}/${config.virtual.id}`,
			strong: `${config.tiers.strong.provider}/${config.tiers.strong.id}`,
			cheap: `${config.tiers.cheap.provider}/${config.tiers.cheap.id}`,
		});
	};

	pi.on("session_start", (_event, ctx) => {
		lastCwd = ctx.cwd;
		bootOnce(ctx.cwd);
	});

	pi.on("agent_start", (_event, ctx) => {
		lastCwd = ctx.cwd;
		bootOnce(ctx.cwd);
	});

	pi.on("tool_execution_end", (event) => {
		liveToolErrorStreak = event.isError ? liveToolErrorStreak + 1 : 0;
		const bag = lastState?.signals ?? emptySignals();
		lastState = {
			decisionCount: lastState?.decisionCount ?? 0,
			lastDispatch: lastState?.lastDispatch,
			lastTier: lastState?.lastTier,
			phase: lastState?.phase,
			signals: { ...bag, toolErrorStreak: liveToolErrorStreak },
		};
	});

	pi.on("message_end", (event, ctx) => {
		lastCwd = ctx.cwd;
		const msg = event.message;
		if (msg?.role !== "assistant") return;
		const usage = (msg as { usage?: unknown }).usage;
		if (usage == null) return;
		pi.appendEntry("routed-harness.usage", {
			ts: new Date().toISOString(),
			provider: (msg as { provider?: string }).provider,
			model: (msg as { model?: string }).model,
			usage,
		});
	});

	pi.registerVirtualModel<RouterState>({
		provider: config.virtual.provider,
		id: config.virtual.id,
		name: config.virtual.name,
		thinkingLevels: config.virtual.thinkingLevels as (
			| "off"
			| "minimal"
			| "low"
			| "medium"
			| "high"
			| "xhigh"
		)[],
		contextWindow: 200_000,
		maxTokens: 16_384,
		async route(request, ctx) {
			lastCwd = ctx.cwd;
			const base = request.state ?? lastState;
			const stateIn: RouterState | undefined = base
				? {
						...base,
						signals: {
							...(base.signals ?? emptySignals()),
							toolErrorStreak: Math.max(
								base.signals?.toolErrorStreak ?? 0,
								liveToolErrorStreak,
							),
						},
					}
				: liveToolErrorStreak > 0
					? {
							decisionCount: 0,
							signals: { ...emptySignals(), toolErrorStreak: liveToolErrorStreak },
						}
					: undefined;
			const { route, record, state } = await runPipeline(
				request,
				ctx,
				config,
				stateIn,
			);
			lastState = state;
			liveToolErrorStreak = state.signals.toolErrorStreak;
			writeDecision(pi, lastCwd, record);
			return route;
		},
	});

	registerRouteCommand(pi, config, () => lastState);
	registerSubtaskTool(pi, config);
}
