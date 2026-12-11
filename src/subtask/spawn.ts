import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import type { SubtaskResult, SubtaskSpec, SubtaskUsage } from "./spec.js";

export type SpawnOptions = {
	cwd: string;
	prompt: string;
	spec: SubtaskSpec;
	/** Override model from spec, e.g. faux/cheap for smoke. */
	model?: string;
	timeoutMs?: number;
	signal?: AbortSignal;
	/** Injected for tests — skip real process. */
	runner?: (args: {
		command: string;
		args: string[];
		cwd: string;
		signal?: AbortSignal;
	}) => Promise<{
		code: number | null;
		stdout: string;
		stderr: string;
		spawnError?: Error;
	}>;
};

function getPiInvocation(args: string[]): { command: string; args: string[] } {
	const currentScript = process.argv[1];
	const isBunVirtualScript =
		currentScript !== undefined &&
		(currentScript.startsWith("/$bunfs/root/") ||
			/^[A-Za-z]:[\\/]~BUN[\\/]root[\\/]/.test(currentScript));
	if (currentScript && !isBunVirtualScript && existsSync(currentScript)) {
		return { command: process.execPath, args: [currentScript, ...args] };
	}
	const execName = basename(process.execPath).toLowerCase();
	const isGenericRuntime = /^(node|bun)(\.exe)?$/.test(execName);
	if (!isGenericRuntime) {
		return { command: process.execPath, args };
	}
	return { command: "pi", args };
}

function emptyUsage(): SubtaskUsage {
	return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
}

function parseJsonLines(stdout: string): {
	text: string;
	usage: SubtaskUsage;
	provider?: string;
	model?: string;
} {
	const usage = emptyUsage();
	const texts: string[] = [];
	let provider: string | undefined;
	let model: string | undefined;

	for (const line of stdout.split(/\r?\n/)) {
		if (!line.trim()) continue;
		let event: {
			type?: string;
			message?: {
				role?: string;
				content?: unknown;
				usage?: {
					input?: number;
					output?: number;
					cacheRead?: number;
					cacheWrite?: number;
					cost?: { total?: number } | number;
					totalTokens?: number;
				};
				provider?: string;
				model?: string;
			};
		};
		try {
			event = JSON.parse(line);
		} catch {
			continue;
		}
		if (event.type !== "message_end" || event.message?.role !== "assistant") {
			continue;
		}
		const msg = event.message;
		provider = msg.provider ?? provider;
		model = msg.model ?? model;
		if (msg.usage) {
			usage.input += msg.usage.input ?? 0;
			usage.output += msg.usage.output ?? 0;
			usage.cacheRead += msg.usage.cacheRead ?? 0;
			usage.cacheWrite += msg.usage.cacheWrite ?? 0;
			const cost = msg.usage.cost;
			usage.cost +=
				typeof cost === "number" ? cost : (cost?.total ?? 0);
			if (msg.usage.totalTokens) usage.totalTokens = msg.usage.totalTokens;
		}
		const content = msg.content;
		if (typeof content === "string") texts.push(content);
		else if (Array.isArray(content)) {
			for (const block of content) {
				if (block && typeof block === "object" && "text" in block) {
					texts.push(String((block as { text: string }).text));
				}
			}
		}
	}

	return { text: texts.join("\n").trim(), usage, provider, model };
}

async function defaultRunner(opts: {
	command: string;
	args: string[];
	cwd: string;
	signal?: AbortSignal;
	timeoutMs: number;
}): Promise<{
	code: number | null;
	stdout: string;
	stderr: string;
	spawnError?: Error;
}> {
	return new Promise((resolve) => {
		let settled = false;
		let stdout = "";
		let stderr = "";
		let killTimer: ReturnType<typeof setTimeout> | undefined;
		const finish = (result: {
			code: number | null;
			stdout: string;
			stderr: string;
			spawnError?: Error;
		}) => {
			if (settled) return;
			settled = true;
			if (killTimer) clearTimeout(killTimer);
			opts.signal?.removeEventListener("abort", onAbort);
			resolve(result);
		};

		let proc: ReturnType<typeof spawn>;
		const onAbort = () => {
			try {
				proc.kill("SIGTERM");
			} catch {
				/* ignore */
			}
		};

		try {
			proc = spawn(opts.command, opts.args, {
				cwd: opts.cwd,
				shell: false,
				stdio: ["ignore", "pipe", "pipe"],
			});
		} catch (error) {
			finish({
				code: null,
				stdout: "",
				stderr: "",
				spawnError: error instanceof Error ? error : new Error(String(error)),
			});
			return;
		}

		proc.stdout?.on("data", (d) => {
			stdout += d.toString();
		});
		proc.stderr?.on("data", (d) => {
			stderr += d.toString();
		});
		proc.on("error", (error) => {
			finish({ code: null, stdout, stderr, spawnError: error });
		});
		proc.on("close", (code) => {
			finish({ code, stdout, stderr });
		});

		killTimer = setTimeout(() => {
			try {
				proc.kill("SIGTERM");
			} catch {
				/* ignore */
			}
			finish({
				code: null,
				stdout,
				stderr: stderr + "\n(timeout)",
				spawnError: new Error(`Subtask timed out after ${opts.timeoutMs}ms`),
			});
		}, opts.timeoutMs);

		if (opts.signal) {
			if (opts.signal.aborted) onAbort();
			else opts.signal.addEventListener("abort", onAbort, { once: true });
		}
	});
}

/**
 * Spawn an isolated `pi` subprocess with a written agent spec (fresh context).
 * Does not rewrite parent session context.
 */
export async function spawnSubtask(opts: SpawnOptions): Promise<SubtaskResult> {
	const model = opts.model ?? opts.spec.model ?? "faux/cheap";
	const timeoutMs = opts.timeoutMs ?? 120_000;
	let tmpDir: string | null = null;
	let promptPath: string | null = null;

	try {
		const args: string[] = ["--mode", "json", "-p", "--no-session", "--model", model];
		if (opts.spec.tools.length) {
			args.push("--tools", opts.spec.tools.join(","));
		}
		if (opts.spec.systemPrompt.trim()) {
			tmpDir = mkdtempSync(join(tmpdir(), "routed-subtask-"));
			promptPath = join(tmpDir, "system.md");
			writeFileSync(promptPath, opts.spec.systemPrompt, "utf8");
			args.push("--append-system-prompt", promptPath);
		}
		args.push(opts.prompt);

		const invocation = getPiInvocation(args);
		const outcome = opts.runner
			? await opts.runner({
					command: invocation.command,
					args: invocation.args,
					cwd: opts.cwd,
					signal: opts.signal,
				})
			: await defaultRunner({
					command: invocation.command,
					args: invocation.args,
					cwd: opts.cwd,
					signal: opts.signal,
					timeoutMs,
				});

		if (outcome.spawnError) {
			return {
				ok: false,
				text: "",
				error: `Failed to spawn subtask: ${outcome.spawnError.message}`,
				exitCode: outcome.code,
			};
		}
		if (outcome.code !== 0) {
			const parsed = parseJsonLines(outcome.stdout);
			return {
				ok: false,
				text: parsed.text,
				error:
					outcome.stderr.trim() ||
					`Subtask exited with code ${outcome.code}`,
				usage: parsed.usage,
				provider: parsed.provider,
				model: parsed.model ?? model,
				exitCode: outcome.code,
			};
		}

		const parsed = parseJsonLines(outcome.stdout);
		return {
			ok: true,
			text: parsed.text || "(no assistant text)",
			usage: parsed.usage,
			provider: parsed.provider,
			model: parsed.model ?? model,
			exitCode: outcome.code,
		};
	} finally {
		if (tmpDir) {
			try {
				rmSync(tmpDir, { recursive: true, force: true });
			} catch {
				/* ignore */
			}
		}
	}
}
