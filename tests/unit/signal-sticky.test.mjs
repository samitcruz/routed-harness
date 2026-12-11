/**
 * Unit: sticky high-thinking still blocks step-down despite stable signals.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enforcePolicy, loadPolicyConfig } from "../../src/policy/enforce.ts";

describe("sticky vs stable step-down", () => {
	it("force-stays on continuation with previous thinking high", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "continuation",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "strong",
				previousThinking: "high",
				toolErrorStreak: 0,
				retryCount: 0,
				dwellOnTier: 5,
				cooldownRemaining: 0,
			},
			policy,
		);
		assert.equal(decision.ruleId, "no_switch_continuation_thinking");
		assert.equal(decision.forceStay, true);
		assert.equal(decision.tier, "strong");
		assert.equal(decision.signalDriven, false);
	});
});
