/**
 * Unit: heuristic recommends cheap on trivial user text;
 * policy lifts to strong when path is src/auth/x.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHeuristicEngine } from "../../src/engines/heuristic.ts";
import { enforcePolicy, loadPolicyConfig } from "../../src/policy/enforce.ts";

describe("policy floor + heuristic", () => {
	it("heuristic recommends cheap on trivial user text", () => {
		const engine = createHeuristicEngine();
		const rec = engine.recommend({
			reason: "user",
			recentText: "ping",
			touchedPaths: [],
		});
		assert.equal(rec.tier, "cheap");
		assert.equal(rec.reason, "trivial_user");
	});

	it("policy lifts cheap → strong for src/auth/x.ts", () => {
		const policy = loadPolicyConfig();
		const decision = enforcePolicy(
			{
				reason: "user",
				recommendedTier: "cheap",
				recommendedThinking: "low",
				touchedPaths: ["src/auth/x.ts"],
			},
			policy,
		);
		assert.equal(decision.tier, "strong");
		assert.equal(decision.ruleId, "floor_sensitive_path_strong");
		assert.equal(decision.decision, "lift");
	});
});
