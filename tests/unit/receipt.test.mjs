import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildReceipt } from "../../src/observability/receipt.ts";

describe("buildReceipt", () => {
	it("summarizes decisions for end-of-task receipt", () => {
		const decisions = [
			{
				ts: "2026-01-01T00:00:00.000Z",
				virtual: { provider: "copperline", id: "auto" },
				reason: "direct",
				engine: { id: "heuristic", reason: "simple" },
				policy: { ruleId: "allow", decision: "allow" },
				economics: { action: "stay", stayEstimate: 1, switchEstimate: 2 },
				dispatch: { provider: "google", id: "gemini-2.5-flash-lite", thinkingLevel: "off" },
				selectionVsDispatch: { selection: "copperline/auto", dispatch: "google/gemini-2.5-flash-lite" },
			},
		];
		const receipt = buildReceipt(decisions, "heuristic");
		assert.equal(receipt.decisionCount, 1);
		assert.equal(receipt.engine, "heuristic");
		assert.deepEqual(receipt.tiersSeen, ["google/gemini-2.5-flash-lite"]);
		assert.match(receipt.lastDispatch, /google\/gemini-2.5-flash-lite/);
		assert.equal(receipt.decisions[0].policy, "allow/allow");
	});
});
