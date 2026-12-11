import type { TierName } from "../engines/types.js";
import { emptySignals, type SignalBag } from "./types.js";

export { emptySignals };
export type { SignalBag };

/** Record a tool_execution_end outcome. */
export function recordToolEnd(bag: SignalBag, isError: boolean): SignalBag {
	if (isError) {
		return { ...bag, toolErrorStreak: bag.toolErrorStreak + 1 };
	}
	return { ...bag, toolErrorStreak: 0 };
}

/** Update retry streak from the current route reason. */
export function recordRouteReason(bag: SignalBag, reason: string): SignalBag {
	if (reason === "retry") {
		return { ...bag, retryCount: bag.retryCount + 1 };
	}
	return { ...bag, retryCount: 0 };
}

/**
 * After a dispatch: update dwell and cooldown.
 * signalDriven = policy step_up / step_down fired this turn.
 */
export function afterDispatch(
	bag: SignalBag,
	opts: {
		prevTier?: TierName;
		nextTier: TierName;
		signalDriven: boolean;
		cooldownTurns: number;
	},
): SignalBag {
	const dwell =
		opts.prevTier === opts.nextTier ? bag.dwellOnTier + 1 : 1;

	let cooldown = bag.cooldownRemaining;
	if (opts.signalDriven) {
		cooldown = opts.cooldownTurns;
	} else if (cooldown > 0) {
		cooldown -= 1;
	}

	return {
		...bag,
		dwellOnTier: dwell,
		cooldownRemaining: cooldown,
	};
}

export function mergeSignals(
	base: SignalBag | undefined,
	patch: Partial<SignalBag>,
): SignalBag {
	return { ...(base ?? emptySignals()), ...patch };
}
