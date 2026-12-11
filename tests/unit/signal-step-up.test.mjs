/**
 * Unit: tool-error streak ≥2 → policy step_up lifts cheap→strong.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enforcePolicy, loadPolicyConfig } from "../../src/policy/enforce.ts";

describe("signal step-up", () => {
	it("lifts cheap → strong when toolErrorStreak >= 2", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "continuation",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "cheap",
				previousThinking: "low",
				toolErrorStreak: 2,
				retryCount: 0,
				dwellOnTier: 1,
				cooldownRemaining: 0,
			},
			policy,
		);
		assert.equal(decision.tier, "strong");
		assert.equal(decision.ruleId, "step_up_on_tool_errors");
		assert.equal(decision.signalDriven, true);
	});

	it("lifts on retry_count >= 1", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "retry",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "cheap",
				previousThinking: "low",
				toolErrorStreak: 0,
				retryCount: 1,
				dwellOnTier: 1,
				cooldownRemaining: 0,
			},
			policy,
		);
		assert.equal(decision.tier, "strong");
		assert.equal(decision.ruleId, "step_up_on_retry");
		assert.equal(decision.signalDriven, true);
	});
});
