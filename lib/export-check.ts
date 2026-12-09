import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export type ProblemKind =
	| 'missing-route'
	| 'unexpected-route'
	| 'broken-link'
	| 'broken-fragment'
	| 'duplicate-id'
	| 'forbidden-string'
	| 'missing-in-search';

export interface SearchExpectation {
	/** The index file, relative to the export directory: 'search.json'. */
	file: string;
	/** The addresses of the pages the index must hold. */
	routes: readonly string[];
}

export interface ExportProblem {
	kind: ProblemKind;
	where: string;
	detail: string;
}

/** Strings that never belong in the public build: a 1Password reference and a tailnet host. */
export const FORBIDDEN: readonly RegExp[] = [
	/(?<![\w])op:\/\//i,
	/(?<![\w-])[a-z0-9-]+\.ts\.net(?![\w-])/i,
];

const TEXT_FILE = /\.(?:html|xml|txt|json|svg|js|css|webmanifest)$/;

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Words separated by commas or new lines; each is a literal, whole-word, case-insensitive pattern. */
export function denylistFromEnv(value: string | undefined): RegExp[] {
	return (value ?? '')
		.split(/[,\n]/)
		.map((word) => word.trim())
		.filter((word) => word !== '')
		.map((word) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, 'iu'));
}

async function listFiles(dir: string, prefix = ''): Promise<string[]> {
	const found: string[] = [];
	for (const entry of await readdir(join(dir, prefix), { withFileTypes: true })) {
		const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
		if (entry.isDirectory()) found.push(...(await listFiles(dir, rel)));
		else found.push(rel);
	}
	return found;
}

function isSitePage(file: string): boolean {
	if (!file.endsWith('.html') || file === '404.html' || file.startsWith('_next/')) return false;
	return !/^_[^/]*\.html$/.test(file);
}

function routeOf(file: string): string {
	if (file === 'index.html') return '/';
	return `/${file.replace(/\.html$/, '')}`;
}

/** The HTML pages of the site: not 404.html, not the builder's own `_*.html` pages. */
export async function listPages(outDir: string): Promise<string[]> {
	return (await listFiles(outDir)).filter(isSitePage).map(routeOf);
}

/**
 * Reads the JS escapes of `<`, `>` and `&` (`\u003c`, `\u003e`, `\u0026`, hex digits in either case) as the
 * characters they stand for: Next writes the page text into an inline script with these escapes. No other escape is read.
 */
export function decodeScriptEscapes(text: string): string {
	return text.replace(
		/\\u00(3c|3e|26)/gi,
		(_, digits: string) => ({ '3c': '<', '3e': '>', '26': '&' })[digits.toLowerCase()] as string,
	);
}

function stripScripts(html: string): string {
	return html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
}

function attributeValues(html: string, names: string): string[] {
	const re = new RegExp(`\\s(?:${names})=(?:"([^"]*)"|'([^']*)')`, 'gi');
	return [...html.matchAll(re)].map((m) => m[1] ?? m[2] ?? '');
}

interface DenylistMatch {
	start: number;
	end: number;
	/** The entry's number in the list as given, from 1. */
	number: number;
}

/**
 * Every match of every denylist entry in `text`, entry by entry. Finding a word and hiding it both read this, so the
 * two cannot differ. Each entry is searched as an empty lookahead that captures the match: after an empty match
 * `matchAll` moves on by one code point, so every position is tried, matches of one entry may overlap, and the walk
 * always ends.
 */
function denylistMatches(text: string, denylist: readonly RegExp[]): DenylistMatch[] {
	return denylist.flatMap((entry, index) => {
		const starts = new RegExp(`(?=(${entry.source}))`, `${entry.flags.replace(/[gy]/g, '')}g`);
		return [...text.matchAll(starts)].map((m) => ({
			start: m.index,
			end: m.index + (m[1] ?? '').length,
			number: index + 1,
		}));
	});
}

/**
 * Hides every character of `text` that lies in a match of a denylist entry. Matches that overlap or touch make one
 * span, and each span becomes `denylist entry #<n>`: n is the entry with the longest match in the span (in UTF-16
 * units), the lowest number on a tie. The text outside the spans stays as it is.
 */
function maskDenylist(text: string, denylist: readonly RegExp[]): string {
	const spans: { start: number; end: number; best: DenylistMatch }[] = [];
	for (const match of denylistMatches(text, denylist).sort((a, b) => a.start - b.start)) {
		const last = spans.at(-1);
		if (last === undefined || match.start > last.end) {
			spans.push({ start: match.start, end: match.end, best: match });
			continue;
		}
		last.end = Math.max(last.end, match.end);
		const length = match.end - match.start;
		const bestLength = last.best.end - last.best.start;
		if (length > bestLength || (length === bestLength && match.number < last.best.number)) {
			last.best = match;
		}
	}
	let out = '';
	let at = 0;
	for (const span of spans) {
		out += `${text.slice(at, span.start)}denylist entry #${span.best.number}`;
		at = span.end;
	}
	return out + text.slice(at);
}

export async function checkExport(
	outDir: string,
	expected: readonly string[],
	denylist: readonly RegExp[] = [],
	search?: SearchExpectation,
): Promise<ExportProblem[]> {
	const problems: ExportProblem[] = [];
	const files = await listFiles(outDir);
	const fileSet = new Set(files);
	const pageFiles = files.filter(isSitePage);
	const pages = new Set(pageFiles.map(routeOf));
	// 404.html is no route of the site, but its links and ids are read like those of a page.
	const readFiles = fileSet.has('404.html') ? [...pageFiles, '404.html'] : pageFiles;

	if (!fileSet.has('404.html')) {
		problems.push({
			kind: 'missing-route',
			where: '/404',
			detail: '404.html is not in the export',
		});
	}
	for (const route of expected) {
		const isFile = /\.[^/]+$/.test(route);
		const present = isFile ? fileSet.has(route.slice(1)) : pages.has(route);
		if (!present)
			problems.push({ kind: 'missing-route', where: route, detail: 'not in the export' });
	}
	const expectedSet = new Set(expected);
	for (const route of pages) {
		if (!expectedSet.has(route)) {
			problems.push({ kind: 'unexpected-route', where: route, detail: 'no such route is planned' });
		}
	}

	const idsOf = new Map<string, Set<string>>();
	const htmlOf = new Map<string, string>();
	for (const file of readFiles) {
		const html = stripScripts(await readFile(join(outDir, file), 'utf8'));
		htmlOf.set(file, html);
		const seen = new Set<string>();
		const repeated = new Set<string>();
		for (const id of attributeValues(html, 'id')) {
			if (seen.has(id)) repeated.add(id);
			seen.add(id);
		}
		idsOf.set(routeOf(file), seen);
		for (const id of repeated)
			problems.push({ kind: 'duplicate-id', where: routeOf(file), detail: id });
	}

	for (const [file, html] of htmlOf) {
		const where = routeOf(file);
		for (const link of attributeValues(html, 'href|src')) {
			const hashAt = link.indexOf('#');
			const fragment = hashAt === -1 ? '' : link.slice(hashAt + 1);
			const head = hashAt === -1 ? link : link.slice(0, hashAt);
			if (head === '') {
				if (fragment !== '' && !idsOf.get(where)?.has(fragment)) {
					problems.push({ kind: 'broken-fragment', where, detail: link });
				}
				continue;
			}
			if (!head.startsWith('/') || head.startsWith('//')) continue;
			const path = head.split('?')[0] ?? head;
			const isPage = pages.has(path);
			if (!isPage && !fileSet.has(path.slice(1))) {
				problems.push({ kind: 'broken-link', where, detail: link });
			} else if (isPage && fragment !== '' && !idsOf.get(path)?.has(fragment)) {
				problems.push({ kind: 'broken-fragment', where, detail: link });
			}
		}
	}

	for (const file of files) {
		if (file.startsWith('_next/') || !TEXT_FILE.test(file)) continue;
		const text = decodeScriptEscapes(await readFile(join(outDir, file), 'utf8'));
		for (const pattern of FORBIDDEN) {
			if (pattern.test(text)) {
				problems.push({ kind: 'forbidden-string', where: `/${file}`, detail: pattern.source });
			}
		}
		for (const number of new Set(denylistMatches(text, denylist).map((match) => match.number))) {
			problems.push({
				kind: 'forbidden-string',
				where: `/${file}`,
				detail: `denylist entry #${number}`,
			});
		}
	}

	if (search !== undefined) {
		if (!fileSet.has(search.file)) {
			problems.push({
				kind: 'missing-in-search',
				where: `/${search.file}`,
				detail: 'no search index',
			});
		} else {
			const index = await readFile(join(outDir, search.file), 'utf8');
			for (const route of search.routes) {
				if (!index.includes(JSON.stringify(route))) {
					problems.push({ kind: 'missing-in-search', where: route, detail: search.file });
				}
			}
		}
	}

	return problems.map((problem) => ({
		...problem,
		where: maskDenylist(problem.where, denylist),
		detail: maskDenylist(problem.detail, denylist),
	}));
}
