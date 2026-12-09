import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { load } from 'js-yaml';

// The frontmatter block as fumadocs-mdx cuts it, and its YAML reader: a file is a draft here exactly when
// the collection hides it. A leading byte order mark is dropped first.
const FRONTMATTER = /^---\r?\n(.+?)\r?\n---\r?\n?/s;

const BYTE_ORDER_MARK = 0xfeff;

function withoutBom(source: string): string {
	return source.charCodeAt(0) === BYTE_ORDER_MARK ? source.slice(1) : source;
}

function isDraft(source: string): boolean {
	const block = FRONTMATTER.exec(withoutBom(source))?.[1];
	if (block === undefined) return false;
	try {
		const data = load(block);
		return (
			typeof data === 'object' && data !== null && (data as { draft?: unknown }).draft === true
		);
	} catch {
		// Not YAML: the collection refuses the file with its own message, so the file is not hidden here.
		return false;
	}
}

/**
 * The slugs of the published posts of a directory, read from the files: a post is a flat `<slug>.mdx` file
 * and nothing else (the collection takes exactly these, see `source.config.ts`), published unless its
 * frontmatter says `draft: true`. A directory that is missing or holds none gives `[]`. The export check runs
 * outside the bundler, so this does not use the collection; it is an independent count of what the build
 * must emit.
 */
export function publishedSlugs(dir: string): string[] {
	let entries: { name: string; isFile(): boolean }[];
	try {
		entries = readdirSync(dir, { withFileTypes: true });
	} catch {
		return [];
	}
	return entries
		.filter((entry) => entry.isFile() && entry.name.endsWith('.mdx'))
		.filter((entry) => !isDraft(readFileSync(join(dir, entry.name), 'utf8')))
		.map((entry) => entry.name.slice(0, -'.mdx'.length))
		.sort();
}
