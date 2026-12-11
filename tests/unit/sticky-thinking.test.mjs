/**
 * Unit: continuation + previous thinking high → policy forces stay.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enforcePolicy, loadPolicyConfig } from "../../src/policy/enforce.ts";

describe("sticky continuation thinking", () => {
	it("forces stay on continuation when previous thinking is high", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "continuation",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "strong",
				previousThinking: "high",
			},
			policy,
		);
		assert.equal(decision.ruleId, "no_switch_continuation_thinking");
		assert.equal(decision.decision, "force_stay");
		assert.equal(decision.forceStay, true);
		assert.equal(decision.tier, "strong");
		assert.equal(decision.thinkingLevel, "high");
	});

	it("does not force stay on user turns even with high previous thinking", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "user",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "strong",
				previousThinking: "high",
			},
			policy,
		);
		assert.notEqual(decision.ruleId, "no_switch_continuation_thinking");
		assert.equal(decision.forceStay, false);
	});
});
