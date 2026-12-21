import { describe, expect, it } from 'vitest';

import { assetUrl, DocsError, transformDoc } from './docs-transform';

const PAGES = new Map([
	['README.md', '/docs/acme'],
	['GUIDE.md', '/docs/acme/guide'],
	['packages/kit/README.md', '/docs/acme/packages/kit'],
]);
const TREE: Record<string, 'file' | 'dir'> = {
	'': 'dir',
	'README.md': 'file',
	'GUIDE.md': 'file',
	LICENSE: 'file',
	packages: 'dir',
	'packages/kit': 'dir',
	'packages/kit/README.md': 'file',
	'packages/tool': 'dir',
	'packages/tool/index.ts': 'file',
	docs: 'dir',
	'docs/a.md': 'file',
	'docs/images': 'dir',
	'docs/images/shot.png': 'file',
	'docs/images/shot.PNG': 'file',
	'docs/images/a.png': 'file',
	'docs/images/a.jpg': 'file',
	'docs/images/a.jpeg': 'file',
	'docs/images/a.gif': 'file',
	'docs/images/a.webp': 'file',
	'docs/images/a.avif': 'file',
	'tool.mjs': 'file',
	'page.md': 'file',
	'x.htm': 'file',
	'diagram.svg': 'file',
	noext: 'file',
};
// Image targets that must never reach the assets, and ones that must; the source holds a file of each name.
const IMAGE_REFUSED = [
	'shot.png?x.svg',
	'shot.png?x.htm',
	'shot.png?x.mjs',
	'probe.png?a#b.mjs',
	'shot.png#gh-dark-mode-only',
	'probe.mjs#x.png',
	'probe.mjs?x.png',
	'probe.mjs/.png',
	'.png',
	'png',
	'a.png.mjs',
	'probe.png.',
	'dir.png/probe.mjs',
	'probe.svg',
];
const IMAGE_ACCEPTED = ['A.PNG', 'a.PnG', 'dir.v2/shot.png', 'a.mjs.png'];
for (const name of [...IMAGE_REFUSED, ...IMAGE_ACCEPTED]) TREE[name] = 'file';
function run(markdown: string, file = 'README.md') {
	return transformDoc(markdown, {
		product: 'acme',
		repo: 'acme/widgets',
		ref: 'abc123',
		file,
		pages: PAGES,
		entryKind: (path) => TREE[path],
	});
}
const body = (markdown: string, file?: string) => run(`# T\n\n${markdown}\n`, file).body;

describe('docs transform', () => {
	it('takes the title from the first # heading and drops the heading from the body', () => {
		const result = run('# Acme `kit` tool\n\nText.\n\n## Next\n');
		expect(result.title).toBe('Acme kit tool');
		expect(result.body).not.toContain('# Acme');
		expect(result.body).toContain('Text.');
		expect(result.body).toContain('## Next');
	});

	it('fails with missing-title when there is no # heading', () => {
		expect(() => run('## Only\n\nText.\n')).toThrow('README.md: missing-title');
	});

	it.each([
		['[g](./GUIDE.md#setup)', 'README.md', '](/docs/acme/guide#setup)'],
		['[r](../README.md)', 'docs/a.md', '](/docs/acme)'],
		['[k](packages/kit)', 'README.md', '](/docs/acme/packages/kit)'],
		['[k](packages/kit/#use)', 'README.md', '](/docs/acme/packages/kit#use)'],
		['[up](..)', 'docs/a.md', '](/docs/acme)'],
		['[l](LICENSE)', 'README.md', '](https://github.com/acme/widgets/blob/abc123/LICENSE)'],
		[
			'[t](packages/tool)',
			'README.md',
			'](https://github.com/acme/widgets/tree/abc123/packages/tool)',
		],
		[
			'[s](/packages/tool/index.ts#L3)',
			'docs/a.md',
			'](https://github.com/acme/widgets/blob/abc123/packages/tool/index.ts#L3)',
		],
		['[d](docs/a.md)', 'README.md', '](https://github.com/acme/widgets/blob/abc123/docs/a.md)'],
	])('rewrites %s written in %s', (markdown, file, expected) => {
		expect(body(markdown, file)).toContain(expected);
	});

	it.each(['https://example.test/x', 'mailto:a@example.test', '#local', '//example.test/x'])(
		'leaves %s alone',
		(url) => {
			expect(body(`[x](${url})`)).toContain(`](${url})`);
		},
	);

	it('fails with broken-link and the line for a target that is not in the repository', () => {
		expect(() => run('# T\n\nOne.\n\n[x](./nope.md)\n')).toThrow(
			'README.md:5: broken-link: ./nope.md',
		);
	});

	it('fails with outside-repo for a target above the repository root', () => {
		expect(() => run('# T\n\n[x](../../x.md)\n', 'docs/a.md')).toThrow(
			'docs/a.md:3: outside-repo: ../../x.md',
		);
	});

	it('rewrites a relative image, keeps its alt and lists the file once', () => {
		const result = run(
			'# T\n\n![Shot one](docs/images/shot.png)\n\n![Again](./docs/images/shot.png)\n',
		);
		expect(result.body).toContain('![Shot one](/docs-assets/acme/docs/images/shot.png)');
		expect(result.body).toContain('![Again](/docs-assets/acme/docs/images/shot.png)');
		expect(result.assets).toEqual([
			{ from: 'docs/images/shot.png', url: '/docs-assets/acme/docs/images/shot.png' },
		]);
	});

	it('gives one address to an image reached from another directory', () => {
		expect(
			run('# T\n\n![S](../../docs/images/shot.png)\n', 'packages/kit/README.md').assets,
		).toEqual([{ from: 'docs/images/shot.png', url: '/docs-assets/acme/docs/images/shot.png' }]);
	});

	it('fails with missing-image for an image that is not a file of the repository', () => {
		expect(() => run('# T\n\n![x](docs/images/none.png)\n')).toThrow(
			'README.md:3: missing-image: docs/images/none.png',
		);
		expect(() => run('# T\n\n![x](docs/images)\n')).toThrow(
			'README.md:3: unsupported-image: docs/images',
		);
	});

	it('leaves an absolute image alone and lists nothing for it', () => {
		const result = run('# T\n\n![x](https://example.test/a.png)\n');
		expect(result.body).toContain('![x](https://example.test/a.png)');
		expect(result.assets).toEqual([]);
	});

	it('drops badges with their links and the paragraph they leave empty', () => {
		const result = run(
			[
				'# T',
				'',
				'Lead.',
				'',
				'[![Release](https://img.shields.io/github/v/release/acme/widgets)](https://github.com/acme/widgets/releases)',
				'[![CI](https://github.com/acme/widgets/actions/workflows/ci.yml/badge.svg)](https://github.com/acme/widgets/actions/workflows/ci.yml)',
				'[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)',
				'',
				'![Shot](docs/images/shot.png)',
				'',
			].join('\n'),
		);
		expect(result.body.trim()).toBe('Lead.\n\n![Shot](/docs-assets/acme/docs/images/shot.png)');
	});

	it('touches nothing inside code', () => {
		const result = run(
			[
				'# T',
				'',
				'Run `acme <tool>',
				'check [x](./nope.md)` now.',
				'',
				'```md',
				'[x](./nope.md) <div>',
				'```',
				'',
			].join('\n'),
		);
		expect(result.body).toContain('<tool>');
		expect(result.body).toContain('[x](./nope.md) <div>');
	});

	it('drops an HTML comment', () => {
		const result = body('A.\n\n<!-- note -->\n\nB.');
		expect(result).not.toContain('note');
		expect(result).toContain('A.');
		expect(result).toContain('B.');
	});

	it.each([
		['<details><summary>More</summary>\n\nText\n\n</details>', 'details'],
		['Press <kbd>K</kbd>.', 'kbd'],
		['Use <name> here.', 'name'],
	])('fails with unsupported-html for %s', (markdown, tag) => {
		expect(() => body(markdown)).toThrow(`README.md:3: unsupported-html: <${tag}`);
	});

	it('rewrites a link definition and refuses an image reference', () => {
		expect(body('[g][guide]\n\n[guide]: ./GUIDE.md')).toContain('[guide]: /docs/acme/guide');
		expect(() => body('![s][shot]\n\n[shot]: docs/images/shot.png')).toThrow(
			'README.md:3: unsupported-reference: ![s][shot]',
		);
	});

	it('keeps a table a table', () => {
		expect(body('| A | B |\n| - | - |\n| 1 | [g](GUIDE.md) |')).toMatch(
			/\|\s*1\s*\|\s*\[g\]\(\/docs\/acme\/guide\)\s*\|/,
		);
	});

	it('decodes percent escapes, resolves the path and keeps the anchor', () => {
		expect(body('[x](docs/%2E%2E/GUIDE.md)')).toContain('](/docs/acme/guide)');
		expect(body('[x](docs/../GUIDE.md#a%20b)')).toContain('](/docs/acme/guide#a%20b)');
		expect(() => body('[x](docs/no%20such.md)')).toThrow(
			'README.md:3: broken-link: docs/no%20such.md',
		);
	});

	it('names the file, the kind and the target in a DocsError', () => {
		let error: unknown;
		try {
			run('# T\n\n[x](./nope.md)\n', 'docs/a.md');
		} catch (caught) {
			error = caught;
		}
		expect(error).toBeInstanceOf(DocsError);
		expect((error as DocsError).name).toBe('DocsError');
		expect(error).toMatchObject({
			kind: 'broken-link',
			where: 'docs/a.md:3',
			message: 'docs/a.md:3: broken-link: ./nope.md',
		});
	});

	it('builds the address of an asset', () => {
		expect(assetUrl('acme', 'docs/images/shot.png')).toBe('/docs-assets/acme/docs/images/shot.png');
	});

	it('keeps a link around an image that is not a badge and drops only the badge from mixed text', () => {
		const result = body(
			'See [![Shot](docs/images/shot.png)](GUIDE.md) and ![b](https://img.shields.io/x) end.',
		);
		expect(result).toContain('[![Shot](/docs-assets/acme/docs/images/shot.png)](/docs/acme/guide)');
		expect(result).not.toContain('shields');
		expect(result).toMatch(/ and\s+end\./);
	});

	it('reports the line of a node inside a table row', () => {
		expect(() => body('| A |\n| - |\n| [x](./nope.md) |')).toThrow(
			'README.md:5: broken-link: ./nope.md',
		);
	});

	it('cuts the detail of unsupported html at 40 characters', () => {
		const long = `<div>${'x'.repeat(60)}</div>`;
		expect(() => body(long)).toThrow(`README.md:3: unsupported-html: ${long.slice(0, 40)}`);
		expect(() => body(long)).not.toThrow(long.slice(0, 41));
	});

	it('keeps the second level-1 heading in the body', () => {
		const result = run('# One\n\nText.\n\n# Two\n');
		expect(result.title).toBe('One');
		expect(result.body).toContain('# Two');
	});

	it('fails with missing-title for an empty level-1 heading', () => {
		expect(() => run('#\n\nText.\n')).toThrow('README.md: missing-title');
	});

	it('fails with broken-link for a target with a broken percent escape and for an empty one', () => {
		expect(() => body('[x](%E0%A4%A)')).toThrow('README.md:3: broken-link: %E0%A4%A');
		expect(() => body('[x]()')).toThrow('README.md:3: broken-link: ');
	});

	it('leaves an image anchor and an image address that does not parse alone', () => {
		const result = run('# T\n\n![a](#frag) ![b](http://[bad)\n');
		expect(result.body).toContain('![a](#frag)');
		expect(result.body).toContain('![b](http://\\[bad)');
		expect(result.assets).toEqual([]);
	});

	it('keeps what is left of a link that held a badge among other content', () => {
		const result = body('[![b](https://example.test/badge.svg) CI status](GUIDE.md) **bold** end');
		expect(result).toContain('[ CI status](/docs/acme/guide)');
		expect(result).toContain('**bold** end');
		expect(result).not.toContain('badge');
		expect(body('[](GUIDE.md)')).toContain('[](/docs/acme/guide)');
	});

	it.each(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif'])(
		'accepts a .%s image and lists it as an asset',
		(ext) => {
			const path = `docs/images/a.${ext}`;
			const result = run(`# T\n\n![x](${path})\n`);
			expect(result.assets).toEqual([{ from: path, url: `/docs-assets/acme/${path}` }]);
		},
	);

	it('compares the extension of an image without regard to case', () => {
		expect(run('# T\n\n![x](docs/images/shot.PNG)\n').assets).toEqual([
			{ from: 'docs/images/shot.PNG', url: '/docs-assets/acme/docs/images/shot.PNG' },
		]);
	});

	it.each(IMAGE_REFUSED)(
		'refuses the image target %s although a file of that name exists',
		(target) => {
			expect(TREE[target]).toBe('file');
			expect(() => run(`# T\n\n![x](<${target}>)\n`)).toThrow(
				`README.md:3: unsupported-image: ${target}`,
			);
		},
	);

	it('refuses an image whose percent-escaped path holds a query', () => {
		TREE['shot.png?x.png'] = 'file';
		expect(() => run('# T\n\n![x](shot.png%3Fx.png)\n')).toThrow(
			'README.md:3: unsupported-image: shot.png%3Fx.png',
		);
	});

	it.each(IMAGE_ACCEPTED)('accepts the image target %s under its own name', (target) => {
		expect(run(`# T\n\n![x](${target})\n`).assets).toEqual([
			{ from: target, url: `/docs-assets/acme/${target}` },
		]);
		expect(run(`# T\n\n![x](${target})\n`).body).toContain(`](/docs-assets/acme/${target})`);
	});

	it.each(['tool.mjs', 'page.md', 'x.htm', 'diagram.svg', 'noext'])(
		'fails with unsupported-image for the image target %s, and lists no asset',
		(target) => {
			expect(() => run(`# T\n\n![x](${target})\n`)).toThrow(
				`README.md:3: unsupported-image: ${target}`,
			);
			let error: unknown;
			try {
				run(`# T\n\nOne.\n\n![x](${target})\n`);
			} catch (caught) {
				error = caught;
			}
			expect(error).toBeInstanceOf(DocsError);
			expect(error).toMatchObject({ kind: 'unsupported-image', where: 'README.md:5' });
		},
	);

	it('checks the extension before it looks the file up', () => {
		expect(() => run('# T\n\n![x](missing.svg)\n')).toThrow(
			'README.md:3: unsupported-image: missing.svg',
		);
		expect(() => run('# T\n\n![x](missing.png)\n')).toThrow(
			'README.md:3: missing-image: missing.png',
		);
	});

	it('fails with unsupported-html for text that stands between two comments', () => {
		expect(() => body('<!-- a --> keep me <!-- b -->')).toThrow(
			'README.md:3: unsupported-html: <!-- a --> keep me <!-- b -->',
		);
		expect(() => body('<!-- a --> keep me')).toThrow('README.md:3: unsupported-html: <!-- a -->');
		expect(() => body('<!-- a')).toThrow('README.md:3: unsupported-html: <!-- a');
	});

	it('drops several comments in one block and keeps the text around it', () => {
		const result = body('Before.\n\n<!-- a -->\n<!-- b -->  <!-- c -->\n\nAfter.');
		expect(result).toContain('Before.');
		expect(result).toContain('After.');
		expect(result).not.toMatch(/<!--|[abc] -->/);
	});

	it('drops a comment that holds a tag, and a comment spread over lines', () => {
		const result = body('A.\n\n<!-- note <b>x</b>\nmore -->\n\nB.');
		expect(result).not.toContain('note');
		expect(result).not.toContain('<b>');
		expect(result).toContain('A.');
		expect(result).toContain('B.');
	});

	it.each(['<!--> keep me -->', '<!---> keep me -->', '<!-- a --!> keep me -->'])(
		'fails with unsupported-html for %s, which a browser shows as text',
		(markdown) => {
			expect(() => body(markdown)).toThrow(`README.md:3: unsupported-html: ${markdown}`);
		},
	);

	// A linear scan takes about 0.1 s here, a quadratic one tens of seconds: the 5 s limit tells them apart on a slow runner too.
	it('reads the comments of a very long block in linear time', () => {
		const timed = (markdown: string) => {
			const start = performance.now();
			try {
				body(markdown);
			} catch {
				// unsupported-html is the answer for an unterminated comment
			}
			return performance.now() - start;
		};
		expect(timed('<!--'.repeat(100_000))).toBeLessThan(5_000);
		expect(timed('<!-- a -->'.repeat(100_000))).toBeLessThan(5_000);
		expect(() => body('<!--'.repeat(100_000))).toThrow('README.md:3: unsupported-html: <!--<!--');
		expect(body('A.\n\n' + '<!-- a -->'.repeat(100_000) + '\n\nB.')).toMatch(/A\.\s+B\./);
	}, 30_000);
});
