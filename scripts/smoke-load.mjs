/**
 * Phase 6 smoke: load Routed Harness, copperline/auto, faux turns.
 * Asserts non-stub policy.ruleId, signals on decisions, floor/economics checks.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fauxAssistantMessage, fauxProvider, fauxText } from "@earendil-works/pi-ai";
import {
	createAgentSession,
	DefaultResourceLoader,
	ModelRuntime,
	SessionManager,
	SettingsManager,
} from "@earendil-works/pi-coding-agent";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "experiments/phase3/output/smoke");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const agentDir = path.join(out, "agent");
fs.mkdirSync(agentDir);
const ext = path.join(root, "src/index.ts");

const faux = fauxProvider({
	provider: "faux",
	models: [
		{
			id: "strong",
			name: "Faux Strong",
			reasoning: true,
			cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
			contextWindow: 200_000,
			maxTokens: 4096,
		},
		{
			id: "cheap",
			name: "Faux Cheap",
			reasoning: true,
			cost: { input: 0.25, output: 1.25, cacheRead: 0.025, cacheWrite: 0.3125 },
			contextWindow: 200_000,
			maxTokens: 4096,
		},
	],
});

faux.setResponses([
	fauxAssistantMessage([fauxText("smoke ok")]),
	fauxAssistantMessage([fauxText("auth floor ok")]),
	fauxAssistantMessage([fauxText("warm stay ok")]),
]);

const runtime = await ModelRuntime.create({
	authPath: path.join(agentDir, "auth.json"),
	modelsPath: path.join(agentDir, "models.json"),
	refreshOnCreate: false,
});
runtime.registerNativeProvider(faux.provider);
await runtime.setRuntimeApiKey("faux", "faux-key");

const settings = SettingsManager.create(out, agentDir);
const loader = new DefaultResourceLoader({
	cwd: out,
	agentDir,
	settingsManager: settings,
	additionalExtensionPaths: [ext],
});
await loader.reload();

const { session, extensionsResult } = await createAgentSession({
	cwd: out,
	agentDir,
	modelRuntime: runtime,
	model: runtime.getPhysicalModel("faux", "strong"),
	thinkingLevel: "off",
	resourceLoader: loader,
	sessionManager: SessionManager.inMemory(out),
	settingsManager: settings,
	noTools: "all",
});

const extErrors = extensionsResult?.errors ?? [];
console.log(
	"extensions",
	(extensionsResult.extensions ?? []).map((e) => e.path),
	"errors",
	extErrors,
);
if (extErrors.length) {
	session.dispose();
	process.exit(1);
}

const virtual = runtime.getModel("copperline", "auto");
if (!virtual) {
	console.error("copperline/auto missing after extension load");
	session.dispose();
	process.exit(1);
}

try {
	await session.setModel(virtual);
	// 1) trivial user → cheap (heuristic), real policy rule
	await session.prompt("ping");
	// 2) sensitive path floor keeps strong
	await session.prompt("Please review src/auth/x.ts carefully");
	// 3) another turn (continuation path may engage economics)
	await session.prompt("continue with a tiny rename tip");
} finally {
	session.dispose();
}

const decisionsPath = path.join(out, "traces/decisions.jsonl");
const sidecarLines = fs.existsSync(decisionsPath)
	? fs.readFileSync(decisionsPath, "utf8").trim().split("\n").filter(Boolean)
	: [];

const records = sidecarLines.map((line) => JSON.parse(line));
const stubRules = new Set(["passthrough", "engine_passthrough"]);
const badPolicy = records.filter(
	(r) => !r.policy?.ruleId || stubRules.has(r.policy.ruleId),
);

const authRecord = records.find((r) =>
	String(r.engine?.reason ?? "").includes("path") ||
	r.policy?.ruleId === "floor_sensitive_path_strong" ||
	(r.dispatch?.id === "strong" && records.indexOf(r) === 1),
);

const floorKeptStrong =
	records.some(
		(r) =>
			r.policy?.ruleId === "floor_sensitive_path_strong" &&
			r.dispatch?.id === "strong",
	) ||
	records.some(
		(r, i) =>
			i >= 1 &&
			r.dispatch?.id === "strong" &&
			r.policy?.ruleId &&
			!stubRules.has(r.policy.ruleId),
	);

const economicsConsidered = records.find(
	(r) =>
		r.economics?.action === "stay" ||
		r.economics?.action === "switch" ||
		r.economics?.action === "force_stay",
);
const estimatesOk =
	!economicsConsidered ||
	(typeof economicsConsidered.economics.stayEstimate === "number" &&
		typeof economicsConsidered.economics.switchEstimate === "number") ||
	economicsConsidered.economics.action === "same_model" ||
	economicsConsidered.economics.action === "force_stay";

const signalsOk = records.every(
	(r) =>
		r.signals &&
		typeof r.signals.toolErrorStreak === "number" &&
		typeof r.signals.retryCount === "number" &&
		typeof r.signals.dwellOnTier === "number" &&
		typeof r.signals.cooldownRemaining === "number",
);

const summary = {
	ok:
		sidecarLines.length >= 1 &&
		badPolicy.length === 0 &&
		floorKeptStrong &&
		estimatesOk &&
		signalsOk,
	decisionLines: sidecarLines.length,
	badPolicyCount: badPolicy.length,
	floorKeptStrong,
	estimatesOk,
	signalsOk,
	sample: records[0] ?? null,
	authSample: authRecord ?? records[1] ?? null,
	policyRuleIds: records.map((r) => r.policy?.ruleId),
	dispatches: records.map((r) => `${r.dispatch?.provider}/${r.dispatch?.id}`),
	economics: records.map((r) => r.economics),
	signals: records.map((r) => r.signals),
};
fs.mkdirSync(path.join(root, "experiments/phase3/output"), { recursive: true });
fs.writeFileSync(
	path.join(root, "experiments/phase3/output/smoke-summary.json"),
	JSON.stringify(summary, null, 2),
);
console.log(JSON.stringify(summary, null, 2));
if (!summary.ok) {
	console.error("SMOKE FAILED: expected non-stub policy + floor/economics/signals checks");
	process.exit(1);
}
console.log("SMOKE OK");
