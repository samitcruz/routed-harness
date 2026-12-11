import type { DecisionEngine, EngineInput, EngineRecommendation, TierName } from "./types.js";

const SENSITIVE_HINTS = [/auth\//i, /payments\//i, /crypto\//i, /\/auth\b/i, /\/payments\b/i];

const TRIVIAL_RE =
	/^(hi|hello|hey|ok|okay|thanks|thank you|ping|smoke|status|what time|who are you)[\s.!?]*$/i;

function pathImpliesStrong(text: string, paths: string[]): boolean {
	const blob = `${text}\n${paths.join("\n")}`;
	return SENSITIVE_HINTS.some((re) => re.test(blob));
}

function looksTrivial(text: string): boolean {
	const t = text.trim();
	if (!t) return false;
	if (t.length > 80) return false;
	return TRIVIAL_RE.test(t);
}

/**
 * Deterministic heuristic engine (default). Advice only — policy may override.
 */
export function createHeuristicEngine(): DecisionEngine {
	return {
		id: "heuristic",
		recommend(input: EngineInput): EngineRecommendation {
			const thinking =
				input.requestThinkingLevel && input.requestThinkingLevel !== "off"
					? input.requestThinkingLevel
					: "medium";

			if ((input.toolErrorStreak ?? 0) >= 2 || (input.retryCount ?? 0) >= 1) {
				return {
					tier: "strong",
					thinkingLevel: thinkingAtLeastMedium(thinking),
					confidence: 0.85,
					reason: "signal_errors_or_retry",
				};
			}

			if (pathImpliesStrong(input.recentText, input.touchedPaths)) {
				return {
					tier: "strong",
					thinkingLevel: thinking === "low" ? "medium" : thinking,
					confidence: 0.9,
					reason: "path_hint_sensitive",
				};
			}

			if (input.reason === "direct") {
				return {
					tier: "cheap",
					thinkingLevel: input.requestThinkingLevel ?? "low",
					confidence: 0.85,
					reason: "direct_cheap",
				};
			}

			if (input.reason === "user") {
				if (looksTrivial(input.recentText)) {
					return {
						tier: "cheap",
						thinkingLevel: "low",
						confidence: 0.75,
						reason: "trivial_user",
					};
				}
				return {
					tier: "strong",
					thinkingLevel: thinking,
					confidence: 0.8,
					reason: "user_default_strong",
				};
			}

			// continuation / retry — sticky preference is advice only
			if (input.previousTier) {
				const tier: TierName = input.previousTier;
				if (
					tier === "strong" &&
					(looksTrivial(input.recentText) || (input.dwellOnTier ?? 0) >= 2) &&
					input.reason === "continuation" &&
					(input.toolErrorStreak ?? 0) === 0
				) {
					return {
						tier: "cheap",
						thinkingLevel: "low",
						confidence: 0.55,
						reason: "simple_continuation_step_down",
					};
				}
				return {
					tier,
					thinkingLevel: input.previousThinking ?? thinking,
					confidence: 0.7,
					reason: "sticky_previous_advice",
				};
			}

			return {
				tier: "strong",
				thinkingLevel: thinking,
				confidence: 0.6,
				reason: "fallback_strong",
			};
		},
	};
}

function thinkingAtLeastMedium(level: string): string {
	const rank: Record<string, number> = {
		off: 0,
		minimal: 1,
		low: 2,
		medium: 3,
		high: 4,
		xhigh: 5,
	};
	return (rank[level] ?? 0) >= 3 ? level : "medium";
}
