/**
 * Phase 2 probe: virtual-model routing with faux provider (no paid API calls).
 * Temporary experiment only — not production router code.
 *
 * Verifies: registration, per-request physical dispatch, continuation after tools,
 * previous model, thinking-level override, router state persistence, resume, retry.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	fauxAssistantMessage,
	fauxProvider,
	fauxText,
	fauxThinking,
	fauxToolCall,
} from "@earendil-works/pi-ai";
import {
	createAgentSession,
	DefaultResourceLoader,
	ModelRuntime,
	SessionManager,
	SettingsManager,
	VIRTUAL_MODEL_STATE_ENTRY,
} from "@earendil-works/pi-coding-agent";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "../output");
fs.mkdirSync(outDir, { recursive: true });
const logPath = path.join(outDir, "virtual-model-probe.jsonl");
fs.writeFileSync(logPath, "");

function log(event) {
	const line = JSON.stringify({ ts: new Date().toISOString(), ...event });
	fs.appendFileSync(logPath, line + "\n");
	console.log(line);
}

const agentDir = path.join(outDir, "agent-dir-virtual");
fs.rmSync(agentDir, { recursive: true, force: true });
fs.mkdirSync(agentDir, { recursive: true });
const sessionFile = path.join(outDir, "virtual-session.jsonl");
if (fs.existsSync(sessionFile)) fs.unlinkSync(sessionFile);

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
	fauxAssistantMessage([
		fauxThinking("planning"),
		fauxText("I will list files."),
		fauxToolCall("ls", { path: "." }),
	]),
	fauxAssistantMessage([fauxText("Listed. Tool follow-up done.")]),
	fauxAssistantMessage([fauxText("Second user turn.")]),
	// Force one error then a successful retry response
	fauxAssistantMessage("forced failure", { stopReason: "error", errorMessage: "simulated overload" }),
	fauxAssistantMessage([fauxText("Recovered after retry.")]),
	fauxAssistantMessage([fauxText("Post-resume turn.")]),
]);

async function makeRuntime() {
	const runtime = await ModelRuntime.create({
		authPath: path.join(agentDir, "auth.json"),
		modelsPath: path.join(agentDir, "models.json"),
		refreshOnCreate: false,
	});
	runtime.registerNativeProvider(faux.provider);
	await runtime.setRuntimeApiKey("faux", "faux-key");
	return runtime;
}

const routeLog = [];

function installRouter(runtime, tag) {
	runtime.registerVirtualModel({
		provider: "probe",
		id: "auto",
		name: "Probe Auto",
		thinkingLevels: ["low", "medium", "high"],
		contextWindow: 200_000,
		maxTokens: 4096,
		async route(request) {
			const stateIn = request.state ?? null;
			let targetId = "strong";
			let thinkingLevel = request.thinkingLevel === "off" ? "medium" : request.thinkingLevel;
			let state = { ...(stateIn && typeof stateIn === "object" ? stateIn : {}), n: ((stateIn && stateIn.n) || 0) + 1 };

			if (request.reason === "retry") {
				targetId = "cheap";
				thinkingLevel = "low";
				state.phase = "retry";
			} else if (request.reason === "continuation") {
				targetId = "cheap";
				thinkingLevel = "low";
				state.phase = "continuation";
			} else if (request.reason === "direct") {
				targetId = "cheap";
				thinkingLevel = "low";
				state = undefined; // ignored for direct
			} else {
				targetId = "strong";
				thinkingLevel = request.thinkingLevel === "high" ? "high" : thinkingLevel;
				state.phase = "user";
			}

			const model = runtime.getPhysicalModel("faux", targetId);
			if (!model) throw new Error(`missing faux/${targetId}`);
			const entry = {
				tag,
				reason: request.reason,
				thinkingIn: request.thinkingLevel,
				previous: request.previous
					? { id: request.previous.model.id, thinkingLevel: request.previous.thinkingLevel }
					: null,
				failed: request.failed
					? {
							id: request.failed.model.id,
							stopReason: request.failed.message.stopReason,
							errorMessage: request.failed.message.errorMessage,
						}
					: null,
				stateIn,
				dispatched: { id: model.id, thinkingLevel },
			};
			routeLog.push(entry);
			log({ type: "route", ...entry });
			return { model, thinkingLevel, state };
		},
	});
}

const runtime = await makeRuntime();
installRouter(runtime, "primary");
const virtual = runtime.getModel("probe", "auto");

const settingsManager = SettingsManager.create(outDir, agentDir);
const resourceLoader = new DefaultResourceLoader({
	cwd: outDir,
	agentDir,
	settingsManager,
	extensionFactories: [
		(pi) => {
			pi.on("session_start", (event) => log({ type: "session_start", reason: event.reason }));
			pi.on("session_compact", (event) =>
				log({ type: "session_compact", reason: event.reason, willRetry: event.willRetry }),
			);
			pi.on("message_end", (event) => {
				const m = event.message;
				if (m?.role === "assistant") {
					log({
						type: "assistant_end",
						provider: m.provider,
						model: m.model,
						thinkingLevel: m.thinkingLevel,
						stopReason: m.stopReason,
						errorMessage: m.errorMessage ?? null,
						usage: m.usage ?? null,
						hasThinking: Array.isArray(m.content)
							? m.content.some((b) => b.type === "thinking")
							: false,
					});
				}
			});
			pi.registerCommand("route", {
				description: "probe status",
				handler: async (args, ctx) => {
					log({
						type: "command_route",
						args,
						selected: ctx.model
							? { provider: ctx.model.provider, id: ctx.model.id, api: ctx.model.api }
							: null,
						thinkingLevel: ctx.thinkingLevel ?? null,
					});
				},
			});
		},
	],
});
await resourceLoader.reload();

const sessionManager = SessionManager.open(sessionFile);
const { session } = await createAgentSession({
	cwd: outDir,
	agentDir,
	modelRuntime: runtime,
	model: virtual,
	thinkingLevel: "high",
	resourceLoader,
	sessionManager,
	settingsManager,
	tools: ["ls"],
});

try {
	log({
		type: "selection_before",
		model: { provider: session.model.provider, id: session.model.id, api: session.model.api },
		thinkingLevel: session.thinkingLevel,
	});

	await session.prompt("Use the ls tool on ., then summarize briefly.");
	await session.prompt("Confirm you finished.");

	// Trigger a failed response then automatic retry if Pi retries errors
	await session.prompt("Please reply once more.");

	try {
		await session.compact("Summarize for probe.");
		log({ type: "compact_ok" });
	} catch (err) {
		log({ type: "compact_error", error: String(err?.message || err) });
	}

	const branch = sessionManager.getBranch();
	const states = branch.filter((e) => e.type === "custom" && e.customType === VIRTUAL_MODEL_STATE_ENTRY);
	log({
		type: "branch_state",
		count: states.length,
		latest: states.at(-1)?.data ?? null,
	});
	log({
		type: "branch_assistants",
		messages: branch
			.filter((e) => e.type === "message" && e.message?.role === "assistant")
			.map((e) => ({
				provider: e.message.provider,
				model: e.message.model,
				thinkingLevel: e.message.thinkingLevel,
				stopReason: e.message.stopReason,
			})),
	});
} finally {
	session.dispose();
}

// Resume
const runtime2 = await makeRuntime();
installRouter(runtime2, "resume");
faux.appendResponses([fauxAssistantMessage([fauxText("Hello after resume.")])]);
const settings2 = SettingsManager.create(outDir, agentDir);
const loader2 = new DefaultResourceLoader({ cwd: outDir, agentDir, settingsManager: settings2 });
await loader2.reload();
const sm2 = SessionManager.open(sessionFile);
const statesBeforeResume = sm2
	.getBranch()
	.filter((e) => e.type === "custom" && e.customType === VIRTUAL_MODEL_STATE_ENTRY);
log({
	type: "resume_prestate",
	count: statesBeforeResume.length,
	latest: statesBeforeResume.at(-1)?.data ?? null,
});

const { session: session2 } = await createAgentSession({
	cwd: outDir,
	agentDir,
	modelRuntime: runtime2,
	model: runtime2.getModel("probe", "auto"),
	thinkingLevel: "medium",
	resourceLoader: loader2,
	sessionManager: sm2,
	settingsManager: settings2,
	tools: [],
	noTools: "all",
});
try {
	await session2.prompt("Resume check — one word.");
} finally {
	session2.dispose();
}

log({
	type: "summary",
	routeCallCount: routeLog.length,
	byReason: Object.fromEntries(
		["user", "continuation", "retry", "direct"].map((r) => [
			r,
			routeLog.filter((x) => x.reason === r).length,
		]),
	),
	sequence: routeLog.map((r) => `${r.tag}:${r.reason}->${r.dispatched.id}/${r.dispatched.thinkingLevel}`),
	logPath,
});
console.error("Wrote", logPath);
