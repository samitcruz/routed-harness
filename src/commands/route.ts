import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { ModelsConfig } from "../config.js";
import type { RouterState } from "../route/pipeline.js";

function statusLines(
	ctx: ExtensionContext,
	config: ModelsConfig,
	getLastState: () => RouterState | undefined,
	getEngine: () => string,
): string {
	const model = ctx.model;
	const virtualId = `${config.virtual.provider}/${config.virtual.id}`;
	const selected = model ? `${model.provider}/${model.id}` : "(none)";
	const isVirtual =
		model?.provider === config.virtual.provider && model?.id === config.virtual.id;
	const state = getLastState();
	const last = state?.lastDispatch;
	const lastLine = last
		? `${last.provider}/${last.id}:${last.thinkingLevel}`
		: "(no dispatch yet)";
	const policy = state?.phase ? `phase=${state.phase}` : "n/a";
	return [
		`Routed Harness status`,
		`  engine:    ${getEngine()}`,
		`  selection: ${selected}${isVirtual ? " (virtual — routing on)" : " (physical — routing off or pinned)"}`,
		`  virtual:   ${virtualId}`,
		`  strong:    ${config.tiers.strong.provider}/${config.tiers.strong.id}`,
		`  cheap:     ${config.tiers.cheap.provider}/${config.tiers.cheap.id}`,
		`  thinking:  ${ctx.thinkingLevel ?? "off"}`,
		`  decisions: ${state?.decisionCount ?? 0}`,
		`  last dispatch: ${lastLine}`,
		`  state:     ${policy}`,
		`  /route off  — pin strong tier and disable virtual routing`,
		`  /model ${virtualId}  — re-enable Best routing`,
	].join("\n");
}

/**
 * Register `/route` (status) and `/route off` (pin physical strong tier).
 */
export function registerRouteCommand(
	pi: ExtensionAPI,
	config: ModelsConfig,
	getLastState: () => RouterState | undefined,
	getEngine: () => string = () => process.env.ROUTED_ENGINE ?? "heuristic",
): void {
	pi.registerCommand("route", {
		description: "Routed Harness status; `/route off` pins the strong tier",
		handler: async (args, ctx) => {
			const arg = (args ?? "").trim().toLowerCase();
			if (arg === "off") {
				const strong = ctx.modelRegistry.find(
					config.tiers.strong.provider,
					config.tiers.strong.id,
				);
				if (!strong) {
					ctx.ui.notify(
						`Cannot pin: ${config.tiers.strong.provider}/${config.tiers.strong.id} not in catalog`,
						"error",
					);
					return;
				}
				const ok = await pi.setModel(strong);
				if (ok) {
					ctx.ui.notify(
						`Routing off — pinned ${strong.provider}/${strong.id}. Select ${config.virtual.provider}/${config.virtual.id} to re-enable.`,
						"info",
					);
				} else {
					ctx.ui.notify("setModel failed while pinning strong tier", "error");
				}
				return;
			}
			ctx.ui.notify(statusLines(ctx, config, getLastState, getEngine), "info");
		},
	});
}
