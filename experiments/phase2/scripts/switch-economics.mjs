/**
 * Phase 2: preliminary stay-vs-switch cost calculator.
 * Prices sourced from provider docs (see PHASE2_VALIDATION.md). Assumptions labeled.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../output");
fs.mkdirSync(outDir, { recursive: true });

/** USD per million tokens. Documented catalog rates, not live billed quotes. */
const models = {
	"anthropic/claude-sonnet-5-5": {
		input: 2,
		output: 10,
		cacheRead: 0.1, // 0.05x
		cacheWrite5m: 2.5, // 1.25x
		cacheWrite1h: 4,
		cacheTtlSec: 300,
		minCacheableTokens: 1024, // ASSUMPTION: Anthropic typically requires ~1024; confirm per model
	},
	"anthropic/claude-haiku-4-5": {
		input: 1,
		output: 5,
		cacheRead: 0.1,
		cacheWrite5m: 1.25,
		cacheWrite1h: 2,
		cacheTtlSec: 300,
		minCacheableTokens: 1024,
	},
	"openai/gpt-6.2-sol": {
		input: 2,
		output: 10,
		cacheRead: 0.1, // 0.05x
		cacheWrite5m: 2.5, // treated as 30m write at 1.25x
		cacheWrite1h: 5, // 12h write 2.5x — labeled as long TTL bucket
		cacheTtlSec: 1800,
		minCacheableTokens: 1024, // ASSUMPTION
	},
};

function usd(tokens, ratePerMTok) {
	return (tokens / 1_000_000) * ratePerMTok;
}

/**
 * Estimate next-call input cost if staying vs switching.
 * ASSUMPTION: full prefix is cacheable; output ignored for switch decision on this call.
 * ASSUMPTION: switch to another model/provider always cold-starts (no cross-model cache reuse).
 */
function estimateStayVsSwitch({
	prefixTokens,
	currentModelId,
	candidateModelId,
	cacheWarm,
	expectedOutputTokens = 0,
	useLongTtlWrite = false,
}) {
	const cur = models[currentModelId];
	const next = models[candidateModelId];
	if (!cur || !next) throw new Error("unknown model id");

	const stayInput = cacheWarm
		? usd(prefixTokens, cur.cacheRead)
		: usd(prefixTokens, cur.input);
	const stayOutput = usd(expectedOutputTokens, cur.output);
	const stay = stayInput + stayOutput;

	const writeRate = useLongTtlWrite ? next.cacheWrite1h : next.cacheWrite5m;
	const switchInput = usd(prefixTokens, writeRate); // cold write on new model
	const switchOutput = usd(expectedOutputTokens, next.output);
	const switchCost = switchInput + switchOutput;

	const ratio = stay === 0 ? null : switchCost / stay;
	return {
		prefixTokens,
		currentModelId,
		candidateModelId,
		cacheWarm,
		stay: { input: stayInput, output: stayOutput, total: stay },
		switch: { input: switchInput, output: switchOutput, total: switchCost },
		switchOverStayRatio: ratio,
		paysOnThisCall: switchCost < stay,
		assumptions: [
			"No cross-model/provider cache reuse",
			"Entire prefix billed as cache read (stay, warm) or cache write (switch)",
			"Output size identical under both choices",
			`minCacheableTokens assumed ${cur.minCacheableTokens}; not validated live`,
		],
	};
}

const scenarios = [
	estimateStayVsSwitch({
		prefixTokens: 60_000,
		currentModelId: "anthropic/claude-sonnet-5-5",
		candidateModelId: "anthropic/claude-haiku-4-5",
		cacheWarm: true,
		expectedOutputTokens: 2_000,
	}),
	estimateStayVsSwitch({
		prefixTokens: 60_000,
		currentModelId: "anthropic/claude-sonnet-5-5",
		candidateModelId: "anthropic/claude-haiku-4-5",
		cacheWarm: false,
		expectedOutputTokens: 2_000,
	}),
	estimateStayVsSwitch({
		prefixTokens: 60_000,
		currentModelId: "anthropic/claude-sonnet-5-5",
		candidateModelId: "openai/gpt-6.2-sol",
		cacheWarm: true,
		expectedOutputTokens: 2_000,
	}),
];

const out = { generatedAt: new Date().toISOString(), models, scenarios };
const outPath = path.join(outDir, "switch-economics.json");
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(JSON.stringify(scenarios, null, 2));
console.error("Wrote", outPath);
