import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { DecisionRecord } from "./trace.js";

export const RECEIPT_ENTRY = "routed-harness.receipt";

export type TaskReceipt = {
	ts: string;
	decisionCount: number;
	engine?: string;
	tiersSeen: string[];
	lastDispatch?: string;
	decisions: Array<{
		ts: string;
		reason: string;
		engine: string;
		policy: string;
		economics: string;
		dispatch: string;
	}>;
	source: "session-buffer" | "jsonl";
};

/**
 * Build a compact end-of-task receipt from in-memory decisions (and optional JSONL).
 */
export function buildReceipt(
	decisions: DecisionRecord[],
	engine?: string,
): TaskReceipt {
	const tiersSeen = [
		...new Set(decisions.map((d) => `${d.dispatch.provider}/${d.dispatch.id}`)),
	];
	const last = decisions[decisions.length - 1];
	return {
		ts: new Date().toISOString(),
		decisionCount: decisions.length,
		engine,
		tiersSeen,
		lastDispatch: last
			? `${last.dispatch.provider}/${last.dispatch.id}:${last.dispatch.thinkingLevel}`
			: undefined,
		decisions: decisions.map((d) => ({
			ts: d.ts,
			reason: d.reason,
			engine: `${d.engine.id}:${d.engine.reason}`,
			policy: `${d.policy.ruleId}/${d.policy.decision}`,
			economics: d.economics.action,
			dispatch: `${d.dispatch.provider}/${d.dispatch.id}:${d.dispatch.thinkingLevel}`,
		})),
		source: "session-buffer",
	};
}

export function writeReceipt(
	pi: ExtensionAPI,
	cwd: string | undefined,
	receipt: TaskReceipt,
): void {
	pi.appendEntry(RECEIPT_ENTRY, receipt);
	if (!cwd) return;
	try {
		const dir = join(cwd, "traces");
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`);
	} catch {
		// Sidecar is best-effort.
	}
}

/** Load decisions.jsonl if present (for validation / offline agreement checks). */
export function loadDecisionsJsonl(cwd: string): DecisionRecord[] {
	const path = join(cwd, "traces", "decisions.jsonl");
	if (!existsSync(path)) return [];
	return readFileSync(path, "utf8")
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean)
		.map((l) => JSON.parse(l) as DecisionRecord);
}
