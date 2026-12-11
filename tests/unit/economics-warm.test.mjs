/**
 * Unit: economics rejects warm Sonnet→Haiku-style switch when stay cache-read < switch write.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	decideEconomics,
	estimateStayVsSwitch,
	loadPricingConfig,
} from "../../src/economics/estimate.ts";

describe("economics warm switch", () => {
	it("rejects warm Sonnet→Haiku when stay cache-read cheaper than switch write", () => {
		const pricing = loadPricingConfig();
		const detail = estimateStayVsSwitch(
			{
				prefixTokens: 60_000,
				currentModelId: "anthropic/claude-sonnet-5-5",
				candidateModelId: "anthropic/claude-haiku-4-5",
				cacheWarm: true,
				expectedOutputTokens: 2_000,
			},
			pricing,
		);
		assert.equal(detail.paysOnThisCall, false);
		assert.ok(detail.stay.total < detail.switch.total);

		const decision = decideEconomics({
			forceStay: false,
			currentKey: "anthropic/claude-sonnet-5-5",
			candidateKey: "anthropic/claude-haiku-4-5",
			prefixTokens: 60_000,
			cacheWarm: true,
			pricing,
		});
		assert.equal(decision.action, "stay");
		assert.ok(decision.stayEstimate != null);
		assert.ok(decision.switchEstimate != null);
		assert.ok(decision.stayEstimate < decision.switchEstimate);
	});
});
