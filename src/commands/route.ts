import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { ModelsConfig } from "../config.js";
import type { RouterState } from "../route/pipeline.js";

function statusLines(
	ctx: ExtensionContext,
	config: ModelsConfig,
	getLastState: () => RouterState | undefined,
): string {
	const model = ctx.model;
	const virtualId = `${config.virtual.provider}/${config.virtual.id}`;
	const selected = model ? `${model.provider}/${model.id}` : "(none)";
	const isVirtual =
		model?.provider === config.virtual.provider && model?.id === config.virtual.id;
	const last = getLastState()?.lastDispatch;
	const lastLine = last
		? `${last.provider}/${last.id}:${last.thinkingLevel}`
		: "(no dispatch yet)";
	return [
		`Routed Harness status`,
		`  selection: ${selected}${isVirtual ? " (virtual — routing on)" : " (physical — routing off or pinned)"}`,
		`  virtual:   ${virtualId}`,
		`  thinking:  ${ctx.thinkingLevel ?? "off"}`,
		`  last dispatch: ${lastLine}`,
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
			ctx.ui.notify(statusLines(ctx, config, getLastState), "info");
		},
	});
}
