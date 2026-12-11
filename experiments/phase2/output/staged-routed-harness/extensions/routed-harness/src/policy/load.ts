import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TierName } from "../engines/types.js";
import type { PolicyConfig } from "./types.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const NUM_KEYS = [
	"tool_error_streak_step_up",
	"retry_step_up",
	"min_dwell_before_signal_switch",
	"signal_switch_cooldown_turns",
] as const;

/**
 * Minimal YAML loader for our fixed policy schema (no external yaml dependency).
 */
export function parsePolicyYaml(text: string): PolicyConfig {
	const lines = text.split(/\r?\n/);
	const cfg: {
		version?: string;
		allowed_tiers: TierName[];
		sensitive_path_globs: string[];
		minimum_tier_on_sensitive?: TierName;
		sticky_continuation_min_thinking?: string;
		tool_error_streak_step_up?: number;
		retry_step_up?: number;
		min_dwell_before_signal_switch?: number;
		signal_switch_cooldown_turns?: number;
	} = {
		allowed_tiers: [],
		sensitive_path_globs: [],
	};
	let listKey: "allowed_tiers" | "sensitive_path_globs" | null = null;

	for (const raw of lines) {
		const line = raw.replace(/#.*$/, "");
		if (!line.trim()) continue;

		const listItem = line.match(/^\s+-\s+(.+)$/);
		if (listItem && listKey) {
			const val = listItem[1].trim().replace(/^["']|["']$/g, "");
			if (listKey === "allowed_tiers") {
				cfg.allowed_tiers.push(val as TierName);
			} else {
				cfg.sensitive_path_globs.push(val);
			}
			continue;
		}

		listKey = null;
		const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
		if (!kv) continue;
		const key = kv[1];
		const value = kv[2].trim().replace(/^["']|["']$/g, "");

		if (key === "allowed_tiers" || key === "sensitive_path_globs") {
			listKey = key;
			cfg[key] = [];
			continue;
		}
		if (key === "version") cfg.version = value;
		if (key === "minimum_tier_on_sensitive") {
			cfg.minimum_tier_on_sensitive = value as TierName;
		}
		if (key === "sticky_continuation_min_thinking") {
			cfg.sticky_continuation_min_thinking = value;
		}
		if ((NUM_KEYS as readonly string[]).includes(key) && value !== "") {
			const n = Number(value);
			if (!Number.isNaN(n)) {
				(cfg as Record<string, unknown>)[key] = n;
			}
		}
	}

	if (!cfg.version || !cfg.allowed_tiers?.length) {
		throw new Error("Invalid policy.yaml: missing version or allowed_tiers");
	}

	return {
		version: cfg.version,
		allowed_tiers: cfg.allowed_tiers,
		sensitive_path_globs: cfg.sensitive_path_globs ?? [],
		minimum_tier_on_sensitive: cfg.minimum_tier_on_sensitive ?? "strong",
		sticky_continuation_min_thinking:
			cfg.sticky_continuation_min_thinking ?? "high",
		tool_error_streak_step_up: cfg.tool_error_streak_step_up ?? 2,
		retry_step_up: cfg.retry_step_up ?? 1,
		min_dwell_before_signal_switch: cfg.min_dwell_before_signal_switch ?? 2,
		signal_switch_cooldown_turns: cfg.signal_switch_cooldown_turns ?? 1,
	};
}

export function loadPolicyConfig(overridePath?: string): PolicyConfig {
	const path = overridePath ?? join(root, "config", "policy.yaml");
	return parsePolicyYaml(readFileSync(path, "utf8"));
}
