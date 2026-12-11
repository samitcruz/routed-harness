import type {
	ExtensionContext,
	ModelRouteRequest,
} from "@earendil-works/pi-coding-agent";
import type { TierName } from "./engines/types.js";
import type { ModelsConfig, TierRef } from "./config.js";
import { emptySignals, type SignalBag } from "./signals/types.js";

const PATH_SNIFF =
	/(?:^|[\s"'`(])((?:[\w.-]+\/)*(?:auth|payments|crypto)\/[\w./-]*)/gi;

export type ObserveSignals = {
	reason: string;
	recentText: string;
	touchedPaths: string[];
	prefixTokens: number;
	cacheWarm: boolean;
	previous?: {
		provider: string;
		id: string;
		thinkingLevel?: string;
		tier?: TierName;
	};
	failed?: {
		provider: string;
		id: string;
		thinkingLevel?: string;
	};
	planPhase: boolean;
	/** Execution signal snapshot for policy / traces. */
	exec: SignalBag;
};

function tierOf(ref: TierRef, config: ModelsConfig): TierName | undefined {
	if (ref.provider === config.tiers.strong.provider && ref.id === config.tiers.strong.id) {
		return "strong";
	}
	if (ref.provider === config.tiers.cheap.provider && ref.id === config.tiers.cheap.id) {
		return "cheap";
	}
	return undefined;
}

function messageText(messages: unknown): string {
	if (!Array.isArray(messages)) return "";
	const parts: string[] = [];
	for (const msg of messages) {
		if (!msg || typeof msg !== "object") continue;
		const role = (msg as { role?: string }).role;
		if (role !== "user" && role !== "toolResult" && role !== "tool") continue;
		const content = (msg as { content?: unknown }).content;
		if (typeof content === "string") {
			parts.push(content);
			continue;
		}
		if (Array.isArray(content)) {
			for (const block of content) {
				if (block && typeof block === "object" && "text" in block) {
					parts.push(String((block as { text: string }).text));
				}
			}
		}
	}
	return parts.join("\n");
}

function lastUserText(messages: unknown): string {
	if (!Array.isArray(messages)) return "";
	for (let i = messages.length - 1; i >= 0; i--) {
		const msg = messages[i];
		if (!msg || typeof msg !== "object") continue;
		if ((msg as { role?: string }).role !== "user") continue;
		const content = (msg as { content?: unknown }).content;
		if (typeof content === "string") return content;
		if (Array.isArray(content)) {
			return content
				.filter((b) => b && typeof b === "object" && (b as { type?: string }).type === "text")
				.map((b) => String((b as { text: string }).text))
				.join("\n");
		}
	}
	return "";
}

function sniffPaths(text: string): string[] {
	const found = new Set<string>();
	let m: RegExpExecArray | null;
	const re = new RegExp(PATH_SNIFF.source, PATH_SNIFF.flags);
	while ((m = re.exec(text)) !== null) {
		found.add(m[1].replace(/\\/g, "/"));
	}
	for (const frag of ["src/auth/", "src/payments/", "src/crypto/"]) {
		if (text.includes(frag) || text.includes(frag.replace(/\/$/, ""))) {
			found.add(`${frag}x.ts`);
		}
	}
	return [...found];
}

function estimatePrefixTokens(
	request: ModelRouteRequest,
	ctx: ExtensionContext,
): number {
	try {
		const usage = ctx.getContextUsage?.();
		if (usage && typeof usage === "object") {
			const u = usage as {
				tokens?: number;
				totalTokens?: number;
				input?: number;
				used?: number;
			};
			const n = u.tokens ?? u.totalTokens ?? u.input ?? u.used;
			if (typeof n === "number" && n > 0) return Math.floor(n);
		}
	} catch {
		/* ignore */
	}
	const blob = messageText(request.messages);
	return Math.max(1, Math.ceil(blob.length / 4));
}

/**
 * Observe route request + context into signals for engine / policy / economics.
 */
export function observe(
	request: ModelRouteRequest,
	ctx: ExtensionContext,
	config: ModelsConfig,
	opts?: { planPhase?: boolean; exec?: SignalBag },
): ObserveSignals {
	const sticky = request.failed ?? request.previous;
	const recentText = lastUserText(request.messages) || messageText(request.messages);
	const touchedPaths = sniffPaths(recentText);

	let previous: ObserveSignals["previous"];
	if (request.previous?.model) {
		const m = request.previous.model;
		previous = {
			provider: m.provider,
			id: m.id,
			thinkingLevel: request.previous.thinkingLevel,
			tier: tierOf({ provider: m.provider, id: m.id }, config),
		};
	}

	let failed: ObserveSignals["failed"];
	if (request.failed?.model) {
		const m = request.failed.model;
		failed = {
			provider: m.provider,
			id: m.id,
			thinkingLevel: request.failed.thinkingLevel,
		};
	}

	const prefixTokens = estimatePrefixTokens(request, ctx);
	const cacheWarm =
		request.reason !== "user" && request.reason !== "direct" && !!sticky?.model;

	return {
		reason: request.reason,
		recentText,
		touchedPaths,
		prefixTokens,
		cacheWarm,
		previous,
		failed,
		planPhase: !!opts?.planPhase,
		exec: opts?.exec ?? emptySignals(),
	};
}
