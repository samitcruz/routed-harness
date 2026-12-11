/**
 * Decision engines only recommend. They never call setModel or bypass policy.
 */

export type TierName = "strong" | "cheap";

export type EngineRecommendation = {
	tier: TierName;
	thinkingLevel: string;
	confidence: number;
	reason: string;
};

export type EngineInput = {
	reason: string;
	recentText: string;
	touchedPaths: string[];
	previousTier?: TierName;
	previousThinking?: string;
	requestThinkingLevel?: string;
	/** Phase 6 execution signals (advice only). */
	toolErrorStreak?: number;
	retryCount?: number;
	dwellOnTier?: number;
};

export interface DecisionEngine {
	readonly id: string;
	recommend(input: EngineInput): EngineRecommendation | Promise<EngineRecommendation>;
}
