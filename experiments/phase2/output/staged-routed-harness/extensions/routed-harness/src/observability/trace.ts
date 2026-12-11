import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export const DECISION_ENTRY = "routed-harness.decision";
export const BOOT_ENTRY = "routed-harness.boot";

export type DecisionRecord = {
	ts: string;
	virtual: { provider: string; id: string; thinkingLevel?: string };
	reason: string;
	engine: { id: string; reason: string };
	policy: { ruleId: string; decision: string };
	economics: {
		action: string;
		stayEstimate: number | null;
		switchEstimate: number | null;
	};
	dispatch: {
		provider: string;
		id: string;
		thinkingLevel: string;
	};
	selectionVsDispatch: {
		selection: string;
		dispatch: string;
	};
	/** Phase 6 execution-signal snapshot at decision time. */
	signals?: {
		toolErrorStreak: number;
		retryCount: number;
		dwellOnTier: number;
		cooldownRemaining: number;
	};
};

export function writeDecision(
	pi: ExtensionAPI,
	cwd: string | undefined,
	record: DecisionRecord,
): void {
	pi.appendEntry(DECISION_ENTRY, record);
	if (!cwd) return;
	try {
		const dir = join(cwd, "traces");
		mkdirSync(dir, { recursive: true });
		appendFileSync(join(dir, "decisions.jsonl"), `${JSON.stringify(record)}\n`);
	} catch {
		// Sidecar is best-effort; session entry is authoritative.
	}
}

export function writeBoot(pi: ExtensionAPI, data: Record<string, unknown>): void {
	pi.appendEntry(BOOT_ENTRY, { ts: new Date().toISOString(), ...data });
}
