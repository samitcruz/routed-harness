/**
 * Unit: subtask spawn failure paths + appendUsage on success (spy runner).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadAgentSpec, parseAgentMarkdown } from "../../src/subtask/spec.ts";
import { spawnSubtask } from "../../src/subtask/spawn.ts";

describe("subtask spec + spawn", () => {
	it("loads written scout agent spec", () => {
		const spec = loadAgentSpec("scout");
		assert.equal(spec.name, "scout");
		assert.ok(spec.systemPrompt.length > 0);
		assert.ok(spec.tools.includes("read"));
	});

	it("parseAgentMarkdown rejects missing frontmatter", () => {
		assert.throws(() => parseAgentMarkdown("no frontmatter", "x.md"));
	});

	it("returns structured failure when spawn errors", async () => {
		const spec = loadAgentSpec("scout");
		const result = await spawnSubtask({
			cwd: process.cwd(),
			prompt: "find auth",
			spec,
			runner: async () => ({
				code: null,
				stdout: "",
				stderr: "",
				spawnError: new Error("pi not found"),
			}),
		});
		assert.equal(result.ok, false);
		assert.match(result.error ?? "", /Failed to spawn|pi not found/i);
	});

	it("returns structured failure on non-zero exit", async () => {
		const spec = loadAgentSpec("scout");
		const result = await spawnSubtask({
			cwd: process.cwd(),
			prompt: "find auth",
			spec,
			runner: async () => ({
				code: 2,
				stdout: "",
				stderr: "boom",
			}),
		});
		assert.equal(result.ok, false);
		assert.equal(result.exitCode, 2);
	});

	it("parses assistant usage on success", async () => {
		const spec = loadAgentSpec("scout");
		const line = JSON.stringify({
			type: "message_end",
			message: {
				role: "assistant",
				provider: "faux",
				model: "cheap",
				content: [{ type: "text", text: "scout ok" }],
				usage: {
					input: 10,
					output: 5,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 15,
					cost: { total: 0.01 },
				},
			},
		});
		const result = await spawnSubtask({
			cwd: process.cwd(),
			prompt: "find auth",
			spec,
			runner: async () => ({ code: 0, stdout: `${line}\n`, stderr: "" }),
		});
		assert.equal(result.ok, true);
		assert.equal(result.text, "scout ok");
		assert.equal(result.usage?.input, 10);
		assert.equal(result.provider, "faux");
	});
});
