import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { createHeuristicEngine } from "./heuristic.js";
import { createHostedEngine } from "./hosted.js";
import type { DecisionEngine } from "./types.js";

export type { DecisionEngine, EngineRecommendation, EngineInput, TierName } from "./types.js";
export { createHeuristicEngine } from "./heuristic.js";
export { createHostedEngine, hostedSubstituteRecommend } from "./hosted.js";

export function createEngine(
	name: string | undefined,
	ctx?: ExtensionContext,
): DecisionEngine {
	const id = (name ?? process.env.ROUTED_ENGINE ?? "heuristic").toLowerCase();
	if (id === "hosted") return createHostedEngine(ctx);
	return createHeuristicEngine();
}
