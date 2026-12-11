import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type TierRef = { provider: string; id: string };

export type ModelsConfig = {
	virtual: {
		provider: string;
		id: string;
		name: string;
		thinkingLevels: string[];
	};
	tiers: {
		strong: TierRef;
		cheap: TierRef;
	};
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadModelsConfig(overridePath?: string): ModelsConfig {
	const path = overridePath ?? join(root, "config", "models.json");
	const raw = JSON.parse(readFileSync(path, "utf8")) as ModelsConfig;
	if (!raw?.virtual?.provider || !raw?.tiers?.strong) {
		throw new Error(`Invalid models config at ${path}`);
	}
	return raw;
}
