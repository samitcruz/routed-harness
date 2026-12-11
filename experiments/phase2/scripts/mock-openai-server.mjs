/**
 * Minimal OpenAI-compatible chat completions server for Harbor Pi smoke (no paid keys).
 * Listens on 127.0.0.1:8765 by default.
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_OPENAI_PORT ?? 8765);
const HOST = process.env.MOCK_OPENAI_HOST ?? "127.0.0.1";

const replyText =
	process.env.MOCK_OPENAI_REPLY ??
	"I will write /app/hello.txt with harbor-smoke-ok.\n\nDone.";

const server = http.createServer(async (req, res) => {
	const url = req.url ?? "";
	if (req.method === "GET" && (url === "/health" || url === "/v1/models")) {
		res.writeHead(200, { "content-type": "application/json" });
		res.end(
			JSON.stringify({
				object: "list",
				data: [{ id: "mock-model", object: "model" }],
			}),
		);
		return;
	}

	if (req.method === "POST" && url.includes("/chat/completions")) {
		const chunks = [];
		for await (const c of req) chunks.push(c);
		const body = Buffer.concat(chunks).toString("utf8");
		let model = "mock-model";
		try {
			model = JSON.parse(body).model ?? model;
		} catch {
			/* ignore */
		}
		const payload = {
			id: "chatcmpl-mock",
			object: "chat.completion",
			created: Math.floor(Date.now() / 1000),
			model,
			choices: [
				{
					index: 0,
					message: { role: "assistant", content: replyText },
					finish_reason: "stop",
				},
			],
			usage: { prompt_tokens: 32, completion_tokens: 24, total_tokens: 56 },
		};
		res.writeHead(200, { "content-type": "application/json" });
		res.end(JSON.stringify(payload));
		return;
	}

	res.writeHead(404, { "content-type": "application/json" });
	res.end(JSON.stringify({ error: { message: `no route ${req.method} ${url}` } }));
});

server.listen(PORT, HOST, () => {
	console.log(`mock-openai listening on http://${HOST}:${PORT}`);
});
