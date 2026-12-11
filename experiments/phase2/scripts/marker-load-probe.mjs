/** Load harbor-marker.ts via Pi SDK + faux model. */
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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const out = path.join(root, "experiments/phase2/output/marker-run");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const agentDir = path.join(out, "agent");
fs.mkdirSync(agentDir);
const ext = path.join(root, "experiments/phase2/probes/harbor-marker.ts");

const faux = fauxProvider({
	models: [
		{
			id: "m",
			name: "m",
			reasoning: false,
			cost: { input: 1, output: 1, cacheRead: 0.1, cacheWrite: 1 },
			contextWindow: 1e5,
			maxTokens: 512,
		},
	],
});
faux.setResponses([fauxAssistantMessage([fauxText("ok")])]);

const runtime = await ModelRuntime.create({
	authPath: path.join(agentDir, "auth.json"),
	modelsPath: path.join(agentDir, "models.json"),
	refreshOnCreate: false,
});
runtime.registerNativeProvider(faux.provider);
await runtime.setRuntimeApiKey("faux", "k");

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
	model: runtime.getPhysicalModel("faux", "m"),
	thinkingLevel: "off",
	resourceLoader: loader,
	sessionManager: SessionManager.inMemory(out),
	settingsManager: settings,
	noTools: "all",
});

console.log(
	"extensions",
	extensionsResult.extensions.map((e) => e.path),
	"errors",
	extensionsResult.errors,
);

try {
	await session.prompt("ping");
} finally {
	session.dispose();
}

const probe = path.join(out, ".phase2-probe");
const summary = {
	probeDir: fs.existsSync(probe) ? fs.readdirSync(probe) : [],
	factory: fs.existsSync(path.join(probe, "factory-boot.json"))
		? JSON.parse(fs.readFileSync(path.join(probe, "factory-boot.json"), "utf8"))
		: null,
	marker: fs.existsSync(path.join(probe, "harbor-marker.json"))
		? JSON.parse(fs.readFileSync(path.join(probe, "harbor-marker.json"), "utf8"))
		: null,
};
fs.writeFileSync(path.join(out, "marker-summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
