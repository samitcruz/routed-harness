/**
 * Execution-derived signal bag persisted on RouterState across route() calls.
 */

export type SignalBag = {
	/** Consecutive tool_execution_end events with isError. */
	toolErrorStreak: number;
	/** Consecutive route() calls with reason === "retry". */
	retryCount: number;
	/** Successful dispatches spent on the current tier. */
	dwellOnTier: number;
	/** Turns remaining before another signal-driven switch is allowed. */
	cooldownRemaining: number;
};

export type SignalSnapshot = SignalBag & {
	/** Rule that fired from signals, if any (set after policy). */
	appliedRule?: string;
};

export function emptySignals(): SignalBag {
	return {
		toolErrorStreak: 0,
		retryCount: 0,
		dwellOnTier: 0,
		cooldownRemaining: 0,
	};
}
