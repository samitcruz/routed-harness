/**
 * Harbor Best smoke probe — self-contained virtual model (no local package imports).
 * Proves extension injection can register copperline/auto inside Harbor.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const BOOT = "routed-harness.boot";
const DECISION = "routed-harness.decision";

export default function (pi: ExtensionAPI) {
	let booted = false;
	const bootOnce = () => {
		if (booted) return;
		booted = true;
		pi.appendEntry(BOOT, {
			ts: new Date().toISOString(),
			phase: 6,
			engine: "harbor-best-probe",
			virtual: "copperline/auto",
			note: "Harbor H2 smoke probe",
		});
	};

	pi.on("session_start", () => bootOnce());
	pi.on("agent_start", (_event, ctx) => {
		bootOnce();
		const m = ctx.model;
		pi.appendEntry(DECISION, {
			ts: new Date().toISOString(),
			virtual: { provider: "copperline", id: "auto", thinkingLevel: ctx.thinkingLevel ?? "off" },
			reason: "agent_start",
			engine: { id: "harbor-best-probe", reason: "virtual_registered" },
			policy: { ruleId: "harbor_probe_ok", decision: "allow" },
			economics: { action: "same_model", stayEstimate: null, switchEstimate: null },
			dispatch: {
				provider: m?.provider ?? "unknown",
				id: m?.id ?? "unknown",
				thinkingLevel: ctx.thinkingLevel ?? "off",
			},
			selectionVsDispatch: {
				selection: "copperline/auto:off",
				dispatch: m ? `${m.provider}/${m.id}:${ctx.thinkingLevel ?? "off"}` : "unknown",
			},
			note: "copperline/auto registered; Harbor CLI may still select physical mock for this smoke",
		});
	});

	pi.registerVirtualModel({
		provider: "copperline",
		id: "auto",
		name: "Copperline Auto (Harbor probe)",
		thinkingLevels: ["off", "low", "medium", "high"],
		contextWindow: 200_000,
		maxTokens: 8192,
		route(request, ctx) {
			bootOnce();
			const sticky = request.failed?.model ?? request.previous?.model ?? ctx.model;
			if (!sticky) {
				throw new Error("harbor-best-probe: no physical model available to dispatch");
			}
			const thinkingLevel = request.thinkingLevel ?? "off";
			pi.appendEntry(DECISION, {
				ts: new Date().toISOString(),
				virtual: { provider: "copperline", id: "auto", thinkingLevel },
				reason: request.reason,
				engine: { id: "harbor-best-probe", reason: "passthrough_physical" },
				policy: { ruleId: "harbor_probe_ok", decision: "allow" },
				economics: { action: "same_model", stayEstimate: null, switchEstimate: null },
				dispatch: {
					provider: sticky.provider,
					id: sticky.id,
					thinkingLevel,
				},
				selectionVsDispatch: {
					selection: `copperline/auto:${thinkingLevel}`,
					dispatch: `${sticky.provider}/${sticky.id}:${thinkingLevel}`,
				},
			});
			return { model: sticky, thinkingLevel };
		},
	});
}
