import type { TierName } from "../engines/types.js";

export type PolicyConfig = {
	version: string;
	allowed_tiers: TierName[];
	sensitive_path_globs: string[];
	minimum_tier_on_sensitive: TierName;
	sticky_continuation_min_thinking: string;
	tool_error_streak_step_up: number;
	retry_step_up: number;
	min_dwell_before_signal_switch: number;
	signal_switch_cooldown_turns: number;
};

export type PolicyInput = {
	reason: string;
	recommendedTier: TierName;
	recommendedThinking: string;
	touchedPaths: string[];
	previousTier?: TierName;
	previousThinking?: string;
	planPhase?: boolean;
	/** Execution signals (Phase 6). */
	toolErrorStreak?: number;
	retryCount?: number;
	dwellOnTier?: number;
	cooldownRemaining?: number;
};

export type PolicyDecision = {
	ruleId: string;
	decision: "allow" | "lift" | "force_stay" | "clamp" | "step_down";
	tier: TierName;
	thinkingLevel: string;
	forceStay: boolean;
	/** True when step_up_* or step_down_on_stable fired. */
	signalDriven: boolean;
};
