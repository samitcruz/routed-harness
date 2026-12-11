import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export type ModelRates = {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite5m: number;
	cacheWrite1h: number;
	cacheTtlSec?: number;
	minCacheableTokens?: number;
	aliasOf?: string;
};

export type PricingConfig = {
	defaultExpectedOutputTokens: number;
	models: Record<string, ModelRates>;
};

export type StayVsSwitchInput = {
	prefixTokens: number;
	currentModelId: string;
	candidateModelId: string;
	cacheWarm: boolean;
	expectedOutputTokens?: number;
	useLongTtlWrite?: boolean;
};

export type StayVsSwitchResult = {
	prefixTokens: number;
	currentModelId: string;
	candidateModelId: string;
	cacheWarm: boolean;
	stay: { input: number; output: number; total: number };
	switch: { input: number; output: number; total: number };
	switchOverStayRatio: number | null;
	paysOnThisCall: boolean;
	assumptions: string[];
};

export type EconomicsDecision = {
	action: "stay" | "switch" | "same_model" | "force_stay" | "no_pricing";
	stayEstimate: number | null;
	switchEstimate: number | null;
	detail?: StayVsSwitchResult;
};

function usd(tokens: number, ratePerMTok: number): number {
	return (tokens / 1_000_000) * ratePerMTok;
}

export function loadPricingConfig(overridePath?: string): PricingConfig {
	const path = overridePath ?? join(root, "config", "pricing.json");
	return JSON.parse(readFileSync(path, "utf8")) as PricingConfig;
}

export function modelKey(provider: string, id: string): string {
	return `${provider}/${id}`;
}

/**
 * Port of experiments/phase2/scripts/switch-economics.mjs.
 * ASSUMPTION: full prefix cacheable; no cross-model cache reuse.
 */
export function estimateStayVsSwitch(
	input: StayVsSwitchInput,
	pricing: PricingConfig = loadPricingConfig(),
): StayVsSwitchResult {
	const cur = pricing.models[input.currentModelId];
	const next = pricing.models[input.candidateModelId];
	if (!cur || !next) {
		throw new Error(
			`unknown model id: ${!cur ? input.currentModelId : input.candidateModelId}`,
		);
	}

	const expectedOutput =
		input.expectedOutputTokens ?? pricing.defaultExpectedOutputTokens ?? 0;

	const stayInput = input.cacheWarm
		? usd(input.prefixTokens, cur.cacheRead)
		: usd(input.prefixTokens, cur.input);
	const stayOutput = usd(expectedOutput, cur.output);
	const stay = stayInput + stayOutput;

	const writeRate = input.useLongTtlWrite ? next.cacheWrite1h : next.cacheWrite5m;
	const switchInput = usd(input.prefixTokens, writeRate);
	const switchOutput = usd(expectedOutput, next.output);
	const switchCost = switchInput + switchOutput;

	const ratio = stay === 0 ? null : switchCost / stay;
	return {
		prefixTokens: input.prefixTokens,
		currentModelId: input.currentModelId,
		candidateModelId: input.candidateModelId,
		cacheWarm: input.cacheWarm,
		stay: { input: stayInput, output: stayOutput, total: stay },
		switch: { input: switchInput, output: switchOutput, total: switchCost },
		switchOverStayRatio: ratio,
		paysOnThisCall: switchCost < stay,
		assumptions: [
			"No cross-model/provider cache reuse",
			"Entire prefix billed as cache read (stay, warm) or cache write (switch)",
			"Output size identical under both choices",
			`minCacheableTokens assumed ${cur.minCacheableTokens ?? "n/a"}; not validated live (C1/C4)`,
		],
	};
}

/**
 * Decide stay vs switch. Policy forceStay always wins. Same model → same_model.
 * Switch only if switchEstimate < stayEstimate.
 */
export function decideEconomics(opts: {
	forceStay: boolean;
	currentKey: string | undefined;
	candidateKey: string;
	prefixTokens: number;
	cacheWarm: boolean;
	pricing?: PricingConfig;
}): EconomicsDecision {
	const pricing = opts.pricing ?? loadPricingConfig();

	if (opts.forceStay && opts.currentKey) {
		let stayEstimate: number | null = null;
		let switchEstimate: number | null = null;
		if (
			pricing.models[opts.currentKey] &&
			pricing.models[opts.candidateKey] &&
			opts.currentKey !== opts.candidateKey
		) {
			try {
				const detail = estimateStayVsSwitch(
					{
						prefixTokens: opts.prefixTokens,
						currentModelId: opts.currentKey,
						candidateModelId: opts.candidateKey,
						cacheWarm: opts.cacheWarm,
					},
					pricing,
				);
				stayEstimate = detail.stay.total;
				switchEstimate = detail.switch.total;
			} catch {
				/* ignore */
			}
		}
		return {
			action: "force_stay",
			stayEstimate,
			switchEstimate,
		};
	}

	if (!opts.currentKey || opts.currentKey === opts.candidateKey) {
		return {
			action: "same_model",
			stayEstimate: null,
			switchEstimate: null,
		};
	}

	if (!pricing.models[opts.currentKey] || !pricing.models[opts.candidateKey]) {
		return {
			action: "no_pricing",
			stayEstimate: null,
			switchEstimate: null,
		};
	}

	const detail = estimateStayVsSwitch(
		{
			prefixTokens: opts.prefixTokens,
			currentModelId: opts.currentKey,
			candidateModelId: opts.candidateKey,
			cacheWarm: opts.cacheWarm,
		},
		pricing,
	);

	if (detail.paysOnThisCall) {
		return {
			action: "switch",
			stayEstimate: detail.stay.total,
			switchEstimate: detail.switch.total,
			detail,
		};
	}

	return {
		action: "stay",
		stayEstimate: detail.stay.total,
		switchEstimate: detail.switch.total,
		detail,
	};
}
