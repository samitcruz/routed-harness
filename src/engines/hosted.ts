import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { DecisionEngine, EngineInput, EngineRecommendation } from "./types.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export type HostedConfig = {
	classifier?: {
		type: string;
		provider: string;
		id: string;
	};
	/** When true and classifier missing, fall back to substitute (default true). */
	allowSubstitute?: boolean;
};

function loadHostedConfig(): HostedConfig {
	const path = join(root, "config", "hosted.json");
	if (!existsSync(path)) return { allowSubstitute: true };
	try {
		return JSON.parse(readFileSync(path, "utf8")) as HostedConfig;
	} catch {
		return { allowSubstitute: true };
	}
}

/**
 * Deterministic hosted substitute: keyword / complexity scoring over latest user text.
 * Used when classifier credentials are unavailable (KNOWN_GAPS E1).
 */
export function hostedSubstituteRecommend(input: EngineInput): EngineRecommendation {
	const text = input.recentText.toLowerCase();
	let score = 0;
	const complexHints = [
		"refactor",
		"architecture",
		"race",
		"deadlock",
		"security",
		"auth",
		"payment",
		"crypto",
		"migrate",
		"subtle",
		"cross-cutting",
		"design",
		"debug",
		"investigate",
	];
	const simpleHints = ["typo", "rename", "comment", "format", "ping", "hello", "thanks"];

	for (const h of complexHints) {
		if (text.includes(h)) score += 2;
	}
	for (const h of simpleHints) {
		if (text.includes(h)) score -= 2;
	}
	if (text.length > 400) score += 1;
	if (text.length < 40) score -= 1;

	const thinking =
		input.requestThinkingLevel && input.requestThinkingLevel !== "off"
			? input.requestThinkingLevel
			: score >= 2
				? "high"
				: "medium";

	if (score >= 2) {
		return {
			tier: "strong",
			thinkingLevel: thinking,
			confidence: Math.min(0.85, 0.55 + score * 0.05),
			reason: "hosted_substitute_complex",
		};
	}
	if (score <= -1) {
		return {
			tier: "cheap",
			thinkingLevel: "low",
			confidence: 0.7,
			reason: "hosted_substitute_simple",
		};
	}
	return {
		tier: "strong",
		thinkingLevel: thinking,
		confidence: 0.6,
		reason: "hosted_substitute_default",
	};
}

/**
 * Hosted engine: real classifier when configured + present in registry; else substitute.
 * Must still pass policy — never bypasses enforcement.
 */
export function createHostedEngine(ctx?: ExtensionContext): DecisionEngine {
	const cfg = loadHostedConfig();
	return {
		id: "hosted",
		async recommend(input: EngineInput): Promise<EngineRecommendation> {
			const spec = cfg.classifier;
			if (spec && ctx?.modelRegistry) {
				const classifier = ctx.modelRegistry.findOfType?.(
					"classifier" as never,
					spec.provider,
					spec.id,
				);
				if (classifier && typeof ctx.modelRegistry.classify === "function") {
					try {
						const result = await ctx.modelRegistry.classify(
							classifier,
							{
								state: { prompt: input.recentText.slice(0, 16_000) },
								questions: {
									complexity: {
										type: "choice",
										instructions:
											"How demanding is the software engineering work in `prompt`?",
										criteria: {
											standard: "Ordinary features, fixes, reviews, or questions",
											complex:
												"Subtle design, cross-cutting changes, or hard debugging",
										},
									},
								},
							},
							{},
						);
						const answer =
							result?.stopReason === "stop" ? result.answers?.complexity : undefined;
						const complex =
							answer?.type === "choice" &&
							(answer.probabilities?.complex ?? 0) >= 0.5;
						return {
							tier: complex ? "strong" : "cheap",
							thinkingLevel: complex
								? (input.requestThinkingLevel ?? "high")
								: "low",
							confidence: 0.8,
							reason: complex ? "hosted_classifier_complex" : "hosted_classifier_standard",
						};
					} catch {
						// fall through to substitute
					}
				}
			}
			return hostedSubstituteRecommend(input);
		},
	};
}
