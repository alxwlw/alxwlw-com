import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
	checkExport,
	decodeScriptEscapes,
	denylistFromEnv,
	FORBIDDEN,
	listPages,
} from './export-check';
import { expectedRoutes } from './routes';

const made: string[] = [];

async function site(files: Record<string, string>): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'export-check-'));
	made.push(dir);
	for (const [name, body] of Object.entries(files)) {
		const target = join(dir, name);
		await mkdir(dirname(target), { recursive: true });
		await writeFile(target, body);
	}
	return dir;
}

afterEach(async () => {
	await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const PAGE = '<html><body><p>hello</p></body></html>';
const BASE = { 'index.html': PAGE, '404.html': PAGE };

describe('checkExport', () => {
	it('passes a complete export', async () => {
		const dir = await site(BASE);
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('reports a missing route', async () => {
		const dir = await site(BASE);
		const problems = await checkExport(dir, ['/', '/about']);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatchObject({ kind: 'missing-route', where: '/about' });
	});

	it('reports a missing file route', async () => {
		const dir = await site(BASE);
		const problems = await checkExport(dir, ['/', '/rss.xml']);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatchObject({ kind: 'missing-route', where: '/rss.xml' });
	});

	it('reports a missing 404 page', async () => {
		const dir = await site({ 'index.html': PAGE });
		const problems = await checkExport(dir, ['/']);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatchObject({ kind: 'missing-route', where: '/404' });
	});

	it('reports a page nobody expects', async () => {
		const dir = await site({ ...BASE, 'projects/ghost.html': PAGE });
		const problems = await checkExport(dir, ['/']);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatchObject({ kind: 'unexpected-route', where: '/projects/ghost' });
	});

	it('reports a link to a page that is not there', async () => {
		const dir = await site({ ...BASE, 'index.html': '<a href="/nope">x</a>' });
		const problems = await checkExport(dir, ['/']);
		expect(problems).toEqual([{ kind: 'broken-link', where: '/', detail: '/nope' }]);
	});

	it('accepts a link to a file of the export', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/rss.xml">feed</a><img src="/p/a.png" alt="a">',
			'rss.xml': '<rss></rss>',
			'p/a.png': 'png',
		});
		expect(await checkExport(dir, ['/', '/rss.xml'])).toEqual([]);
	});

	it('accepts a link to another page of the site', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/about">about</a>',
			'about.html': '<a href="/">home</a>',
		});
		expect(await checkExport(dir, ['/', '/about'])).toEqual([]);
	});

	it('reports a fragment that is not on the page', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/#gone">x</a><a href="/#here">y</a><h2 id="here">h</h2>',
		});
		const problems = await checkExport(dir, ['/']);
		expect(problems).toEqual([{ kind: 'broken-fragment', where: '/', detail: '/#gone' }]);
	});

	it('reports an in-page fragment that is not on the page', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="#gone">x</a><a href="#here">y</a><h2 id="here">h</h2>',
		});
		const problems = await checkExport(dir, ['/']);
		expect(problems).toEqual([{ kind: 'broken-fragment', where: '/', detail: '#gone' }]);
	});

	it('reports an id used twice on a page', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<p id="x">a</p><p id="x">b</p><p id="y">c</p>',
		});
		const problems = await checkExport(dir, ['/']);
		expect(problems).toEqual([{ kind: 'duplicate-id', where: '/', detail: 'x' }]);
	});

	it('ignores external, mail and in-page-empty links', async () => {
		const dir = await site({
			...BASE,
			'index.html':
				'<a href="https://example.test/x">a</a><a href="mailto:a@example.test">b</a><a href="#">c</a><a href="//cdn.example.test/x.js">d</a>',
		});
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('accepts a link to a file with a query string', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<link rel="icon" href="/icon.svg?abc123">',
			'icon.svg': '<svg></svg>',
		});
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('does not take a framework page for a page of the site', async () => {
		const dir = await site({ ...BASE, '_not-found.html': PAGE, '_global-error.html': PAGE });
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it.each(['op://vault/item', 'box.tail0000.ts.net'])(
		'reports the built-in forbidden string %s',
		async (needle) => {
			const dir = await site({ ...BASE, 'index.html': `<p>${needle}</p>` });
			const problems = await checkExport(dir, ['/']);
			expect(problems).toHaveLength(1);
			expect(problems[0]?.kind).toBe('forbidden-string');
			expect(FORBIDDEN.map((re) => re.source)).toContain(problems[0]?.detail);
		},
	);

	it('reports a denylist word by its number, not by the word', async () => {
		const dir = await site({ ...BASE, 'index.html': '<p>see example.test</p>' });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('acme\nexample.test'));
		expect(problems).toEqual([
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #2' },
		]);
		expect(JSON.stringify(problems)).not.toContain('example.test');
	});

	it('matches a denylist word whole and without regard to case', async () => {
		const list = denylistFromEnv('acme\nexample.test');
		const hit = await site({ ...BASE, 'index.html': '<p>ACME</p>' });
		expect(await checkExport(hit, ['/'], list)).toHaveLength(1);
		const whole = await site({ ...BASE, 'index.html': '<p>acmeism</p>' });
		expect(await checkExport(whole, ['/'], list)).toEqual([]);
		const glued = await site({ ...BASE, 'index.html': '<p>xacme</p>' });
		expect(await checkExport(glued, ['/'], list)).toEqual([]);
		const literal = await site({ ...BASE, 'index.html': '<p>exampleXtest</p>' });
		expect(await checkExport(literal, ['/'], list)).toEqual([]);
	});

	it('looks for forbidden strings in xml, txt and json, not under _next/', async () => {
		const xml = await site({ ...BASE, 'rss.xml': '<rss>op://x</rss>' });
		expect(await checkExport(xml, ['/', '/rss.xml'])).toHaveLength(1);
		const txt = await site({ ...BASE, 'index.txt': 'op://x' });
		expect(await checkExport(txt, ['/'])).toHaveLength(1);
		const json = await site({ ...BASE, 'data.json': '{"a":"op://x"}' });
		expect(await checkExport(json, ['/'])).toHaveLength(1);
		const framework = await site({ ...BASE, '_next/static/a.txt': 'op://x' });
		expect(await checkExport(framework, ['/'])).toEqual([]);
	});
});

describe('more cases', () => {
	it('does not read links and ids from inline scripts', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<script>var a = \'<a href="/nope" id="x"></a><p id="x"></p>\';</script>',
		});
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('reads single-quoted attributes', async () => {
		const dir = await site({ ...BASE, 'index.html': "<a href='/nope'>x</a>" });
		expect(await checkExport(dir, ['/'])).toEqual([
			{ kind: 'broken-link', where: '/', detail: '/nope' },
		]);
	});

	it('accepts a fragment that is on another page', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/about#top">x</a>',
			'about.html': '<h1 id="top">a</h1>',
		});
		expect(await checkExport(dir, ['/', '/about'])).toEqual([]);
	});

	it('does not check a fragment of a link to a plain file', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/icon.svg#x">x</a>',
			'icon.svg': '<svg/>',
		});
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('does not take an html file under _next/ for a page', async () => {
		const dir = await site({ ...BASE, '_next/static/frame.html': PAGE });
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('does not read binary files for forbidden strings', async () => {
		const dir = await site({ ...BASE, 'p/a.png': 'op://x' });
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it('names the file a forbidden string is in', async () => {
		const dir = await site({ ...BASE, 'index.html': '<p>op://x</p>' });
		const problems = await checkExport(dir, ['/']);
		expect(problems.map((p) => p.where)).toEqual(['/index.html']);
	});

	it('lists the pages of the site without 404 and the framework pages', async () => {
		const dir = await site({
			...BASE,
			'about.html': PAGE,
			'_not-found.html': PAGE,
			'rss.xml': '<rss/>',
		});
		expect((await listPages(dir)).sort()).toEqual(['/', '/about']);
	});

	it('plans the home page', () => {
		expect(expectedRoutes()).toContain('/');
	});
});

describe('round two', () => {
	it('looks for forbidden strings in svg, js, css and webmanifest too', async () => {
		for (const name of ['icon.svg', 'app.js', 'site.css', 'site.webmanifest']) {
			const dir = await site({ ...BASE, [name]: 'op://x' });
			expect(await checkExport(dir, ['/'])).toEqual([
				{ kind: 'forbidden-string', where: `/${name}`, detail: FORBIDDEN[0]?.source },
			]);
		}
	});

	it('matches a denylist word next to an underscore or a hyphen', async () => {
		const list = denylistFromEnv('acme');
		for (const text of ['acme_bot', 'the-acme-bot']) {
			const dir = await site({ ...BASE, 'index.html': `<p>${text}</p>` });
			expect(await checkExport(dir, ['/'], list)).toHaveLength(1);
		}
		const digit = await site({ ...BASE, 'index.html': '<p>acme2</p>' });
		expect(await checkExport(digit, ['/'], list)).toEqual([]);
	});

	it('checks the links and ids of the 404 page', async () => {
		const dir = await site({
			...BASE,
			'404.html': '<a href="/nope">x</a><p id="a"></p><p id="a"></p>',
		});
		expect(await checkExport(dir, ['/'])).toEqual([
			{ kind: 'duplicate-id', where: '/404', detail: 'a' },
			{ kind: 'broken-link', where: '/404', detail: '/nope' },
		]);
	});

	it('masks a denylist word in the route, the link and the file name', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<a href="/acme-gone">x</a> acme',
			'acme.html': PAGE,
		});
		const problems = await checkExport(dir, ['/'], denylistFromEnv('acme'));
		expect(problems.length).toBeGreaterThan(2);
		expect(JSON.stringify(problems).toLowerCase()).not.toContain('acme');
		expect(problems).toContainEqual({
			kind: 'unexpected-route',
			where: '/denylist entry #1',
			detail: 'no such route is planned',
		});
	});
});

describe('masking with several entries', () => {
	it('numbers each masked word by its own entry', async () => {
		const dir = await site({ ...BASE, 'index.html': '<p>ok</p>', 'example.test.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('acme\nexample.test'));
		expect(problems).toEqual([
			{ kind: 'unexpected-route', where: '/denylist entry #2', detail: 'no such route is planned' },
		]);
	});
});

describe('masking entries that share a start', () => {
	it.each([
		['acme\nacme-corp', 2],
		['acme-corp\nacme', 1],
	])('masks the longest entry whatever the order: %j', async (words, number) => {
		const dir = await site({ ...BASE, 'acme-corp.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv(words));
		expect(problems).toEqual([
			{
				kind: 'unexpected-route',
				where: `/denylist entry #${number}`,
				detail: 'no such route is planned',
			},
		]);
		expect(JSON.stringify(problems)).not.toContain('corp');
	});
});

describe('masking overlapping entries', () => {
	it.each(['red-blue\nblue-green', 'blue-green\nred-blue'])(
		'masks the whole of two entries that overlap: %j',
		async (words) => {
			const dir = await site({ ...BASE, 'red-blue-green.html': PAGE });
			const problems = await checkExport(dir, ['/'], denylistFromEnv(words));
			expect(problems).toHaveLength(1);
			expect(problems[0]?.where).toMatch(/^\/denylist entry #[12]$/);
			expect(JSON.stringify(problems)).not.toContain('green');
			expect(JSON.stringify(problems)).not.toContain('red');
		},
	);

	it('masks a chain of three overlapping entries as one span', async () => {
		const dir = await site({ ...BASE, 'a-b-c-d.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('a-b\nb-c\nc-d'));
		expect(problems).toEqual([
			{ kind: 'unexpected-route', where: '/denylist entry #1', detail: 'no such route is planned' },
		]);
	});

	it('merges spans that touch and spans of one entry that overlap itself', async () => {
		const touching = await site({ ...BASE, 'foo--bar.html': PAGE });
		const first = await checkExport(touching, ['/'], denylistFromEnv('foo-\n-bar'));
		expect(first.map((p) => p.where)).toEqual(['/denylist entry #1']);
		const selfOverlap = await site({ ...BASE, 'a-a-a.html': PAGE });
		const second = await checkExport(selfOverlap, ['/'], denylistFromEnv('a-a'));
		expect(second.map((p) => p.where)).toEqual(['/denylist entry #1']);
	});

	it('keeps the text between two separate matches', async () => {
		const dir = await site({ ...BASE, 'acme-b-acme.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('acme'));
		expect(problems.map((p) => p.where)).toEqual(['/denylist entry #1-b-denylist entry #1']);
	});

	it('names the longer entry even when its match starts later, and the lower number on a tie', async () => {
		const later = await site({ ...BASE, 'a-b-cde.html': PAGE });
		const first = await checkExport(later, ['/'], denylistFromEnv('a-b\nb-cde'));
		expect(first.map((p) => p.where)).toEqual(['/denylist entry #2']);
		const tie = await site({ ...BASE, 'a-b-c.html': PAGE });
		const second = await checkExport(tie, ['/'], denylistFromEnv('b-c\na-b'));
		expect(second.map((p) => p.where)).toEqual(['/denylist entry #1']);
	});

	it('names the entry with the longest span in a merged span', async () => {
		const dir = await site({ ...BASE, 'ab-cde.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('ab\nab-cde'));
		expect(problems.map((p) => p.where)).toEqual(['/denylist entry #2']);
	});

	it('keeps the end of a span when a later match inside it ends sooner', async () => {
		const dir = await site({ ...BASE, 'a-b-c.html': PAGE });
		const problems = await checkExport(dir, ['/'], denylistFromEnv('a-b-c\nb'));
		expect(problems.map((p) => p.where)).toEqual(['/denylist entry #1']);
	});
});

describe('one matcher for finding and masking', () => {
	it('reports each entry once per file, however often it is there', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<p>acme acme</p><p>corp</p><p>acme corp</p>',
		});
		const problems = await checkExport(dir, ['/'], denylistFromEnv('corp\nacme'));
		expect(problems).toEqual([
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #1' },
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #2' },
		]);
	});

	it('reads a pattern given with the global or sticky flag like any other', async () => {
		const dir = await site({
			...BASE,
			'index.html': '<p>acme corp</p>',
			'about.html': '<p>corp acme</p>',
			'corp-acme.html': PAGE,
		});
		const problems = await checkExport(dir, ['/', '/about'], [/acme/gi, /corp/iy]);
		const key = (p: { where: string; detail: string }) => `${p.where} ${p.detail}`;
		expect(problems.toSorted((a, b) => (key(a) < key(b) ? -1 : 1))).toEqual([
			{ kind: 'forbidden-string', where: '/about.html', detail: 'denylist entry #1' },
			{ kind: 'forbidden-string', where: '/about.html', detail: 'denylist entry #2' },
			{
				kind: 'unexpected-route',
				where: '/denylist entry #2-denylist entry #1',
				detail: 'no such route is planned',
			},
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #1' },
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #2' },
		]);
	});
});

describe('denylistFromEnv', () => {
	it('reads the denylist from commas and new lines', () => {
		const list = denylistFromEnv('a, b\n\nc');
		expect(list).toHaveLength(3);
		expect(list.every((re) => !re.global)).toBe(true);
		expect(denylistFromEnv(undefined)).toEqual([]);
		expect(denylistFromEnv('')).toEqual([]);
		expect(denylistFromEnv(' \n, ')).toEqual([]);
	});
});

// The escapes are built from the backslash, so that no tool turns them into the characters they stand for.
const BS = String.fromCharCode(92);
const escape = (digits: string) => `${BS}u${digits}`;
const ESC_OPEN = escape('003c');
const ESC_CLOSE = escape('003e');
const ESC_AMP = escape('0026');

describe('decodeScriptEscapes', () => {
	it('reads the escapes of <, > and & in either case and leaves other escapes as they are', () => {
		expect(decodeScriptEscapes(`${ESC_OPEN}${escape('003E')}${ESC_AMP}${escape('003C')}`)).toBe(
			'<>&<',
		);
		const kept = `${escape('0041')} ${BS}u003 ${BS}n ${BS}"`;
		expect(decodeScriptEscapes(kept)).toBe(kept);
	});
});

describe('checkExport of the text an inline script holds', () => {
	const script = (text: string) => `<p>hello</p><script>self.__next_f.push(["${text}"])</script>`;

	it('finds nothing in an escaped placeholder host that the visible text writes with entities', async () => {
		const html = `<p>https://app.&lt;tailnet&gt;.ts.net</p>${script(`https://app.${ESC_OPEN}tailnet${ESC_CLOSE}.ts.net`)}`;
		const dir = await site({ ...BASE, 'index.html': html });
		expect(await checkExport(dir, ['/'])).toEqual([]);
	});

	it.each(['box.tail0000.ts.net', `${ESC_CLOSE}box.tail0000.ts.net`])(
		'still finds a real host in an inline script: %s',
		async (text) => {
			const dir = await site({ ...BASE, 'index.html': script(text) });
			const problems = await checkExport(dir, ['/']);
			expect(problems).toHaveLength(1);
			expect(problems[0]).toMatchObject({ kind: 'forbidden-string', where: '/index.html' });
		},
	);

	it('finds a 1Password reference written right after an escaped bracket', async () => {
		const dir = await site({ ...BASE, 'index.html': script(`${ESC_CLOSE}op://vault/item`) });
		const problems = await checkExport(dir, ['/']);
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatchObject({ kind: 'forbidden-string', where: '/index.html' });
		expect(FORBIDDEN.map((re) => re.source)).toContain(problems[0]?.detail);
	});

	it('finds a denylist word written right after an escaped bracket', async () => {
		const dir = await site({ ...BASE, 'index.html': script(`${ESC_CLOSE}acme`) });
		expect(await checkExport(dir, ['/'], denylistFromEnv('acme'))).toEqual([
			{ kind: 'forbidden-string', where: '/index.html', detail: 'denylist entry #1' },
		]);
	});
});

describe('checkExport of the search index', () => {
	const SEARCH = { file: 'search.json', routes: ['/docs/acme', '/docs/acme/guide'] };
	const index = (...urls: string[]) => JSON.stringify({ docs: urls.map((url) => ({ url })) });
	const EXPECTED = ['/', '/search.json'];

	it('passes an index that holds every docs page', async () => {
		const dir = await site({ ...BASE, 'search.json': index('/docs/acme', '/docs/acme/guide') });
		expect(await checkExport(dir, EXPECTED, [], SEARCH)).toEqual([]);
	});

	it('reports a docs page the search index does not hold', async () => {
		const dir = await site({ ...BASE, 'search.json': index('/docs/acme') });
		expect(await checkExport(dir, EXPECTED, [], SEARCH)).toEqual([
			{ kind: 'missing-in-search', where: '/docs/acme/guide', detail: 'search.json' },
		]);
	});

	it('does not take a longer address for the page', async () => {
		const dir = await site({
			...BASE,
			'search.json': index('/docs/acme/guide', '/docs/acme#top'),
		});
		expect(await checkExport(dir, EXPECTED, [], SEARCH)).toEqual([
			{ kind: 'missing-in-search', where: '/docs/acme', detail: 'search.json' },
		]);
	});

	it('reports a missing search index once', async () => {
		const dir = await site(BASE);
		expect(await checkExport(dir, ['/'], [], SEARCH)).toEqual([
			{ kind: 'missing-in-search', where: '/search.json', detail: 'no search index' },
		]);
	});

	it('checks no search index when none is expected', async () => {
		const dir = await site({ ...BASE, 'search.json': '[]' });
		expect(await checkExport(dir, EXPECTED, [])).toEqual([]);
	});

	it('finds a forbidden string in the search index', async () => {
		const dir = await site({
			...BASE,
			'search.json': index('/docs/acme', '/docs/acme/guide').replace(
				'}]}',
				',"text":"op://v/i"}]}',
			),
		});
		const problems = await checkExport(dir, EXPECTED, [], SEARCH);
		expect(problems).toEqual([
			{ kind: 'forbidden-string', where: '/search.json', detail: FORBIDDEN[0]?.source },
		]);
	});
});
