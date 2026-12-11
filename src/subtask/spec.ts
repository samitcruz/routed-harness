import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

export type SubtaskSpec = {
	name: string;
	description: string;
	tools: string[];
	model?: string;
	systemPrompt: string;
	path: string;
};

export type SubtaskInput = {
	prompt: string;
	agent?: string;
};

export type SubtaskUsage = {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	cost: number;
	totalTokens?: number;
};

export type SubtaskResult = {
	ok: boolean;
	text: string;
	error?: string;
	usage?: SubtaskUsage;
	provider?: string;
	model?: string;
	exitCode?: number | null;
};

/**
 * Parse agent markdown with simple YAML frontmatter.
 * Contract: input `{ prompt, agent? }` → output `{ ok, text, error?, usage? }`.
 * Parent transcript is never injected — only the tool prompt reaches the child.
 */
export function parseAgentMarkdown(text: string, path: string): SubtaskSpec {
	const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
	if (!match) {
		throw new Error(`Invalid agent spec (missing frontmatter): ${path}`);
	}
	const fm = match[1];
	const body = match[2].trim();
	const fields: Record<string, string> = {};
	for (const line of fm.split(/\r?\n/)) {
		const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
		if (!kv) continue;
		fields[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
	}
	const name = fields.name ?? "scout";
	const tools = (fields.tools ?? "")
		.split(",")
		.map((t) => t.trim())
		.filter(Boolean);
	return {
		name,
		description: fields.description ?? "",
		tools,
		model: fields.model,
		systemPrompt: body,
		path,
	};
}

export function loadAgentSpec(agentName = "scout"): SubtaskSpec {
	const path = join(root, "agents", `${agentName}.md`);
	if (!existsSync(path)) {
		throw new Error(`Unknown subtask agent "${agentName}" (expected ${path})`);
	}
	return parseAgentMarkdown(readFileSync(path, "utf8"), path);
}

export function defaultAgentsDir(): string {
	return join(root, "agents");
}
