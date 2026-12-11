/**
 * Unit: after signal switch, cooldown blocks immediate step-down.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { afterDispatch, emptySignals } from "../../src/signals/history.ts";
import { enforcePolicy, loadPolicyConfig } from "../../src/policy/enforce.ts";

describe("signal cooldown anti-oscillation", () => {
	it("blocks step-down while cooldownRemaining > 0", () => {
		const policy = loadPolicyConfig();
		const afterUp = afterDispatch(emptySignals(), {
			prevTier: "cheap",
			nextTier: "strong",
			signalDriven: true,
			cooldownTurns: policy.signal_switch_cooldown_turns,
		});
		assert.equal(afterUp.cooldownRemaining, 1);

		const decision = enforcePolicy(
			{
				reason: "continuation",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "strong",
				previousThinking: "low",
				toolErrorStreak: 0,
				retryCount: 0,
				dwellOnTier: 3,
				cooldownRemaining: afterUp.cooldownRemaining,
			},
			policy,
		);
		assert.notEqual(decision.ruleId, "step_down_on_stable");
		assert.equal(decision.signalDriven, false);
	});

	it("allows step-down when cooldown clear and dwell met", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "continuation",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: [],
				previousTier: "strong",
				previousThinking: "low",
				toolErrorStreak: 0,
				retryCount: 0,
				dwellOnTier: 2,
				cooldownRemaining: 0,
			},
			policy,
		);
		assert.equal(decision.ruleId, "step_down_on_stable");
		assert.equal(decision.tier, "cheap");
		assert.equal(decision.signalDriven, true);
	});
});
