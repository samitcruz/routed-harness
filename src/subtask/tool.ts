import type { Usage } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { ModelsConfig } from "../config.js";
import { loadAgentSpec } from "./spec.js";
import { spawnSubtask } from "./spawn.js";

function toUsage(u: {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	cost: number;
	totalTokens?: number;
}): Usage {
	return {
		input: u.input,
		output: u.output,
		cacheRead: u.cacheRead,
		cacheWrite: u.cacheWrite,
		totalTokens: u.totalTokens ?? u.input + u.output + u.cacheRead + u.cacheWrite,
		cost: {
			input: 0,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			total: u.cost,
		},
	};
}

/** Plain JSON Schema — avoids shipping `typebox` into Harbor trials (upload was too slow). */
const routeSubtaskParams = {
	type: "object",
	properties: {
		prompt: { type: "string", description: "Task for the subagent" },
		agent: {
			type: "string",
			description: 'Agent name under agents/ (default "scout")',
		},
	},
	required: ["prompt"],
} as const;

/**
 * Register `route_subtask` — Level-two independent subtask via Pi subprocess.
 * Always attempts appendUsage on success (local half of S1).
 */
export function registerSubtaskTool(
	pi: ExtensionAPI,
	config: ModelsConfig,
): void {
	pi.registerTool({
		name: "route_subtask",
		label: "Route Subtask",
		description:
			"Run an independent Routed Harness subtask in a fresh Pi process (written agent spec). Does not rewrite parent context. Prefer for scoped recon.",
		promptSnippet: "route_subtask: isolated scout/recon in a child Pi process",
		parameters: routeSubtaskParams as never,
		async execute(_toolCallId, params, signal, onUpdate, ctx) {
			const p = params as { prompt: string; agent?: string };
			const agentName = p.agent?.trim() || "scout";
			let spec;
			try {
				spec = loadAgentSpec(agentName);
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				return {
					content: [{ type: "text", text: JSON.stringify({ ok: false, error: msg }) }],
					details: { ok: false, error: msg },
				};
			}

			onUpdate?.({
				content: [{ type: "text", text: `Spawning subtask agent=${spec.name}…` }],
				details: { ok: true, status: "running" },
			});

			const model =
				spec.model ??
				`${config.tiers.cheap.provider}/${config.tiers.cheap.id}`;

			const result = await spawnSubtask({
				cwd: ctx.cwd,
				prompt: p.prompt,
				spec,
				model,
				signal,
			});

			if (result.ok && result.usage) {
				const [provider, ...rest] = (result.model ?? model).split("/");
				const modelId = rest.join("/") || (result.model ?? model);
				try {
					pi.appendUsage({
						kind: "subagent",
						provider: result.provider ?? provider ?? "unknown",
						model: modelId,
						usage: toUsage(result.usage),
						note: `route_subtask:${spec.name}`,
					});
				} catch {
					// appendUsage best-effort; still return child result
				}
			}

			const payload = {
				ok: result.ok,
				text: result.text,
				error: result.error,
				usage: result.usage,
				model: result.model ?? model,
				exitCode: result.exitCode,
			};

			return {
				content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
				details: payload,
			};
		},
	});
}
