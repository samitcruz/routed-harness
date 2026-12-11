/**
 * Temporary Harbor/Pi load marker — NOT production routing code.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const MARKER_TYPE = "routed-harness.phase2.marker";

export default function (pi: ExtensionAPI) {
	const boot = { factoryAt: new Date().toISOString() };
	try {
		const bootDir = join(process.cwd(), ".phase2-probe");
		mkdirSync(bootDir, { recursive: true });
		writeFileSync(join(bootDir, "factory-boot.json"), JSON.stringify(boot, null, 2));
	} catch (err) {
		console.error("[phase2-marker] factory boot write failed", err);
	}

	const writeMarker = (label: string, ctx: { cwd: string; mode: string; model?: { provider: string; id: string }; sessionManager: { getSessionId(): string; getSessionFile(): string | undefined } }, extra: Record<string, unknown> = {}) => {
		const dir = join(ctx.cwd, ".phase2-probe");
		mkdirSync(dir, { recursive: true });
		const payload = {
			label,
			loadedAt: new Date().toISOString(),
			sessionId: ctx.sessionManager.getSessionId(),
			sessionFile: ctx.sessionManager.getSessionFile() ?? null,
			mode: ctx.mode,
			model: ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : null,
			...extra,
		};
		writeFileSync(join(dir, "harbor-marker.json"), JSON.stringify(payload, null, 2));
		appendFileSync(join(dir, "harbor-marker.log"), `${label} ${payload.loadedAt}\n`);
		pi.appendEntry(MARKER_TYPE, payload);
		return payload;
	};

	pi.on("session_start", (event, ctx) => {
		try {
			writeMarker("session_start", ctx, { reason: event.reason });
		} catch (err) {
			console.error("[phase2-marker] session_start failed", err);
		}
	});

	pi.on("agent_start", (_event, ctx) => {
		try {
			writeMarker("agent_start", ctx);
		} catch (err) {
			console.error("[phase2-marker] agent_start failed", err);
		}
	});

	pi.registerCommand("phase2-marker", {
		description: "Confirm Phase 2 Harbor marker extension is loaded",
		handler: async (_args, ctx) => {
			ctx.ui.notify("phase2 harbor marker loaded", "info");
		},
	});
}
