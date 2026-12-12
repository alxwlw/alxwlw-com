import { load } from 'js-yaml';

/**
 * The `on.push.paths` list of a workflow file, or undefined when the text is not YAML, has no such key or the
 * value is not a list of strings.
 */
export function pushPaths(workflow: string): readonly string[] | undefined {
	let doc: unknown;
	try {
		doc = load(workflow);
	} catch {
		return undefined;
	}
	const child = (value: unknown, key: string): unknown =>
		typeof value === 'object' && value !== null && !Array.isArray(value)
			? (value as Record<string, unknown>)[key]
			: undefined;
	const paths = child(child(child(doc, 'on'), 'push'), 'paths');
	if (!Array.isArray(paths) || !paths.every((item) => typeof item === 'string')) return undefined;
	return paths as string[];
}

/**
 * Whether a path is covered by the patterns of a push `paths` filter, read as GitHub reads it within a subset:
 * `**` is any characters including `/` (a `**` followed by `/` also matches no directory at all, so `**` + `/a.md` covers `a.md`), `*` any characters but `/`, a leading `!` excludes, and the last pattern
 * that matches decides. Any other character (`?`, `+`, `[`, `]`, `.`) is literal.
 */
export function matchesPushPaths(path: string, patterns: readonly string[]): boolean {
	let included = false;
	for (const pattern of patterns) {
		const negated = pattern.startsWith('!');
		const body = negated ? pattern.slice(1) : pattern;
		const source = body
			.replace(/[.+?^${}()|[\]\\*]/g, '\\$&')
			.replaceAll('\\*\\*/', '(?:.*/)?')
			.replaceAll('\\*\\*', '.*')
			.replaceAll('\\*', '[^/]*');
		if (new RegExp(`^${source}$`).test(path)) included = !negated;
	}
	return included;
}
