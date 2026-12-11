/**
 * Remap .js → .ts for node --experimental-strip-types unit tests.
 */
export async function resolve(specifier, context, nextResolve) {
	if (
		specifier.endsWith(".js") &&
		!specifier.includes("node_modules") &&
		(specifier.startsWith(".") || specifier.startsWith("/"))
	) {
		const tsSpec = specifier.replace(/\.js$/, ".ts");
		try {
			return await nextResolve(tsSpec, context);
		} catch {
			return nextResolve(specifier, context);
		}
	}
	return nextResolve(specifier, context);
}
