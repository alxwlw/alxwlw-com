import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { docsRoutes } from '../lib/docs-map';
import { FORBIDDEN } from '../lib/export-check';
import { PRODUCTS } from '../lib/products';
import { expectedRoutes, SEARCH_INDEX_PATH } from '../lib/routes';

const SCRIPT = resolve(import.meta.dirname, 'check-export.mts');
// The tool shim of the toolchain picks its version from the working directory, and the script runs in a
// temp directory: resolve the real binary once, from the repository.
const BUN = spawnSync('bun', ['--print', 'process.execPath'], {
	cwd: resolve(import.meta.dirname, '..'),
	encoding: 'utf8',
}).stdout.trim();
const made: string[] = [];

async function cwdWith(files: Record<string, string>): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'check-export-'));
	made.push(dir);
	for (const [name, body] of Object.entries(files)) {
		const target = join(dir, 'out', name);
		await mkdir(dirname(target), { recursive: true });
		await writeFile(target, body);
	}
	return dir;
}

function run(cwd: string, denylist?: string) {
	const env = { ...process.env };
	delete env.EXPORT_CHECK_DENYLIST;
	if (denylist !== undefined) env.EXPORT_CHECK_DENYLIST = denylist;
	expect(BUN).not.toBe('');
	// A check that never ends is killed here and turns the test red instead of stalling the run.
	const result = spawnSync(BUN, [SCRIPT], {
		cwd,
		env,
		encoding: 'utf8',
		timeout: 10_000,
		maxBuffer: 64 * 1024 * 1024,
	});
	expect(result.signal, 'the check was killed: it did not end in 10 s').toBeNull();
	expect(result.stderr).toBe('');
	return { code: result.status, lines: result.stdout.split('\n').filter((line) => line !== '') };
}

afterEach(async () => {
	await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

// The script runs in a temp directory without `content/`, so it plans no post page; the fixtures plan none
// either, whatever `content/blog` holds while a post is being tried.
const PLANNED = expectedRoutes('no-such-blog-directory');
const isFileRoute = (route: string) => /\.[^/]+$/.test(route);
// An empty page for every planned route but the home page (a feed or another file route gets a file of its
// own name), so that a test sees only the problem it makes and keeps passing when one more page is planned.
const SEARCH_INDEX = JSON.stringify(docsRoutes(PRODUCTS).map((url) => ({ url })));
const PLANNED_PAGES = Object.fromEntries(
	PLANNED.filter((route) => route !== '/').map((route) =>
		isFileRoute(route)
			? [route.slice(1), route === SEARCH_INDEX_PATH ? SEARCH_INDEX : '<rss/>']
			: [`${route.slice(1)}.html`, '<p>page</p>'],
	),
);
const PAGES = PLANNED.filter((route) => !isFileRoute(route)).length;
const GOOD = { 'index.html': '<p>hello</p>', '404.html': '<p>gone</p>', ...PLANNED_PAGES };

describe('check-export script', () => {
	it('exits 1 and names the problem for a broken export', async () => {
		const cwd = await cwdWith({ ...GOOD, 'index.html': '<a href="/nope">x</a>' });
		const result = run(cwd);
		expect(result.code).toBe(1);
		expect(result.lines).toEqual(['denylist: built-in patterns only', 'broken-link /: /nope']);
	});

	it('exits 0 and counts the pages of a good export', async () => {
		const result = run(await cwdWith({ ...GOOD, '_not-found.html': '<p>x</p>' }));
		expect(result.code).toBe(0);
		expect(result.lines.at(-1)).toBe(`export ok: ${PAGES} pages`);
	});

	it('exits 1 when the search index lacks a docs page', async () => {
		const result = run(await cwdWith({ ...GOOD, 'search.json': '[]' }));
		expect(result.code).toBe(1);
		expect(result.lines).toContain('missing-in-search /docs/cc-switch-web: search.json');
	});

	it('says so first when no denylist is given', async () => {
		const cwd = await cwdWith(GOOD);
		expect(run(cwd).lines[0]).toBe('denylist: built-in patterns only');
		expect(run(cwd, '').lines[0]).toBe('denylist: built-in patterns only');
		const given = run(cwd, 'acme');
		expect(given.lines).toEqual([`export ok: ${PAGES} pages`]);
	});

	it('reads the denylist from the environment and passes it to the check', async () => {
		const result = run(await cwdWith({ ...GOOD, '404.html': '<p>acme</p>' }), 'acme');
		expect(result.code).toBe(1);
		expect(result.lines).toEqual(['forbidden-string /404.html: denylist entry #1']);
	});

	it('never prints a denylist word, even from a file name or a route', async () => {
		const cwd = await cwdWith({
			...GOOD,
			'acme.html': '<p>acme</p>',
			'index.html': '<a href="/acme-x">x</a>',
		});
		const result = run(cwd, 'acme');
		expect(result.code).toBe(1);
		expect(result.lines.length).toBeGreaterThan(1);
		expect(result.lines.join('\n').toLowerCase()).not.toContain('acme');
	});

	it('ends and masks an entry whose match starts with a character outside the BMP', async () => {
		const cwd = await cwdWith({ ...GOOD, '😀a.html': '<p>x</p>' });
		const result = run(cwd, '😀a');
		expect(result.code).toBe(1);
		expect(result.lines).toEqual(['unexpected-route /denylist entry #1: no such route is planned']);
	});
});

// Characters that do not show on their own, written by code point so the source shows them.
const ACUTE = String.fromCodePoint(0x301); // combining acute accent
const JOINER = String.fromCodePoint(0x200d); // zero-width joiner

// The denylists the two tests below run over. `env` is the value of the variable, `entries` what it holds.
const LISTS: { env: string; entries: string[] }[] = [
	...[
		['😀a'], // a match that starts with a character outside the BMP
		['😀'], // one character outside the BMP, no letter in it
		['𐐀𐐨'], // letters outside the BMP, with case
		['😀a', 'a😀', 'a'], // entries outside the BMP that overlap each other and a single letter
		[`👨${JOINER}👩`, '👍🏽'], // characters joined into one emoji; a base and a skin-tone modifier, both outside the BMP
		['a'], // a single letter
		['#'], // a single punctuation mark
		['--', '.'], // punctuation only
		['a-b', 'b-c', 'c-d'], // a chain of overlapping entries
		['acme', 'acme-corp'], // one entry the start of another
		['a-a'], // an entry that overlaps itself
		['foo-', '-bar'], // entries that touch
		[`e${ACUTE}`, ACUTE], // combining marks
		['Δέλτα', 'δ'], // Greek, with case
		['x.y', 'a+b', '(c)', '[d]', 'f\\g', 'h$i', 'j|k', 'l{2}', 'm^n', 'o?p', 'q*r'], // regular expression syntax
		['entry', '1', 'denylist'], // words of the mask itself
		['foo bar'], // a space inside
	].map((entries) => ({ env: entries.join('\n'), entries })),
	{ env: ' , \n ,\t', entries: [] }, // nothing left after trimming
];

const FILLERS = ['-', ' ', 'x', 'X', '9', '😀', ACUTE, '#', '.', '_'];
const LETTER_OR_DIGIT = /^[\p{L}\p{N}]$/u;

/**
 * Every match of `entry` in `text`, found without the checker's code: at each position, the text compared with the
 * entry in lower case, and no letter or digit right before or right after it.
 */
function matchesOf(text: string, entry: string): { start: number; end: number }[] {
	const found: { start: number; end: number }[] = [];
	const lower = entry.toLowerCase();
	for (let start = 0; start + entry.length <= text.length; start++) {
		const end = start + entry.length;
		if (text.slice(start, end).toLowerCase() !== lower) continue;
		const lastTwoUnits = text.slice(Math.max(0, start - 2), start);
		const before = [...lastTwoUnits].at(-1) ?? '';
		const after = String.fromCodePoint(text.codePointAt(end) ?? 0x20);
		if (!LETTER_OR_DIGIT.test(before) && !LETTER_OR_DIGIT.test(after)) found.push({ start, end });
	}
	return found;
}

/**
 * `text` as it has to be printed: each run of characters that lie inside a match (overlapping and touching matches
 * make one run) becomes `denylist entry #<n>`, n being the entry with the longest match in the run, the lowest number
 * on a tie; every character outside the runs stays as it is.
 */
function masked(text: string, entries: readonly string[]): string {
	const hits = entries.flatMap((entry, index) =>
		matchesOf(text, entry).map((hit) => ({ ...hit, number: index + 1 })),
	);
	const inside = Array.from({ length: text.length }, () => false);
	for (const hit of hits) inside.fill(true, hit.start, hit.end);
	const runOf = Array.from({ length: text.length }, () => -1);
	const runs: { start: number; end: number }[] = [];
	for (let at = 0; at < text.length; at++) {
		if (!inside[at]) continue;
		if (at === 0 || !inside[at - 1]) runs.push({ start: at, end: at });
		const run = runs.length - 1;
		runOf[at] = run;
		runs[run]!.end = at + 1;
	}
	const best = runs.map(() => ({ length: 0, number: 0 }));
	for (const hit of hits) {
		const run = best[runOf[hit.start]!]!;
		const length = hit.end - hit.start;
		if (length > run.length || (length === run.length && hit.number < run.number)) {
			run.length = length;
			run.number = hit.number;
		}
	}
	let out = '';
	let at = 0;
	runs.forEach((run, index) => {
		out += `${text.slice(at, run.start)}denylist entry #${best[index]!.number}`;
		at = run.end;
	});
	return out + text.slice(at);
}

/** A fixed sequence of numbers in [0, 1): every run builds the same texts. */
function sequence(seed: number): () => number {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const isForbidden = (text: string) => FORBIDDEN.some((pattern) => pattern.test(text));

/** Short texts made of the entries: each entry alone and next to others, and random runs of entries, their characters and fillers. */
function textsOf(entries: readonly string[]): { named: string[]; random: string[] } {
	const named = entries.flatMap((entry) => [
		entry,
		entry.toUpperCase(),
		entry + entry,
		`${entry}-${entry}`,
		`x${entry}`,
		`${entry}x`,
		`9${entry}`,
		`${entry}${ACUTE}`,
		`😀${entry}😀`,
		`_${entry}_`,
		...entries
			.filter((other) => other !== entry)
			.flatMap((other) => [entry + other, `${entry}-${other}`, `${entry} ${other}`]),
	]);
	const tokens = [
		...entries,
		...entries.map((entry) => entry.toUpperCase()),
		...entries.flatMap((entry) => [...entry]),
		...FILLERS,
	];
	const next = sequence(entries.join('|').length + 7);
	const random = Array.from({ length: 150 }, () =>
		Array.from(
			{ length: 1 + Math.floor(next() * 6) },
			() => tokens[Math.floor(next() * tokens.length)],
		).join(''),
	);
	return {
		named: named.filter((text) => !isForbidden(text)),
		random: random.filter((text) => !isForbidden(text)),
	};
}

/**
 * Runs the script over an export whose page names and links hold `names` and `links`, and returns the lines it
 * printed and the lines it has to print, both sorted.
 */
async function checkOver(
	list: { env: string; entries: string[] },
	names: string[],
	links: string[],
) {
	const html = links.map((link) => `<a href="${link}">x</a>`).join('\n');
	const files: Record<string, string> = { ...PLANNED_PAGES, 'index.html': html, '404.html': '' };
	for (const name of names) files[`f/${name}.html`] = name;
	const result = run(await cwdWith(files), list.env);

	const mask = (text: string) => masked(text, list.entries);
	const expected = list.entries.length === 0 ? ['denylist: built-in patterns only'] : [];
	for (const name of names) {
		expected.push(`unexpected-route ${mask(`/f/${name}`)}: ${mask('no such route is planned')}`);
	}
	for (const link of links) expected.push(`broken-link ${mask('/')}: ${mask(link)}`);
	for (const [file, body] of Object.entries(files)) {
		list.entries.forEach((entry, index) => {
			if (matchesOf(body, entry).length > 0) {
				expected.push(
					`forbidden-string ${mask(`/${file}`)}: ${mask(`denylist entry #${index + 1}`)}`,
				);
			}
		});
	}
	return { code: result.code, printed: result.lines.toSorted(), expected: expected.toSorted() };
}

describe('masking every denylist', () => {
	it.each(LISTS.map((list) => [JSON.stringify(list.env), list] as const))(
		'replaces every match and nothing else, in names, links and findings: %s',
		async (_, list) => {
			const { named, random } = textsOf(list.entries);
			const names = [...new Map(named.map((text) => [text.toLowerCase(), text])).values()];
			const links = [...named, ...random].map((text) => `/t/${text}`);
			const { code, printed, expected } = await checkOver(list, names, links);
			expect(code).toBe(1);
			expect(printed).toEqual(expected);
		},
		60_000,
	);

	it.each(LISTS.map((list) => [JSON.stringify(list.env), list] as const))(
		'ends on texts of 50 000 units: %s',
		async (_, list) => {
			const first = list.entries[0] ?? '-';
			const long = (piece: string) => piece.repeat(Math.ceil(50_000 / piece.length));
			const { random } = textsOf(list.entries);
			const links = [long(first), long(`${first}-`), long(random.join(''))].map(
				(text) => `/t/${text}`,
			);
			const { code, printed, expected } = await checkOver(list, [], links);
			expect(code).toBe(1);
			expect(printed).toEqual(expected);
		},
		60_000,
	);
});
