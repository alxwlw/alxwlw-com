import { describe, expect, it } from 'vitest';

import { docsPages, docsRoot, docsRoutes, editUrl, mapProblems } from './docs-map';
import { getProduct, PRODUCTS } from './products';

const ACME = { slug: 'acme', repo: 'acme/widgets', branch: 'main' };
const page = (file: string, slug: string) => ({ file, slug });

describe('docs maps', () => {
	it('gives every page of the five maps its address, in the order of the list and of each map', () => {
		expect(docsRoutes(PRODUCTS)).toEqual([
			'/docs/cc-switch-web',
			'/docs/cc-switch-web/deploy',
			'/docs/keepcanon',
			'/docs/keepcanon/cli',
			'/docs/keepcanon/rules',
			'/docs/keepcanon/workflows',
			'/docs/keepcanon/canon-author',
			'/docs/keepcanon/glossary',
			'/docs/keepcanon/release',
			'/docs/keepcanon/packages/repo-rules',
			'/docs/canon',
			'/docs/canon/release',
			'/docs/canon/packages/oxlint-config',
			'/docs/canon/packages/tsconfig',
			'/docs/wf-sync',
			'/docs/plane-bridge',
			'/docs/plane-bridge/integrations/plane-hooks',
			'/docs/plane-bridge/integrations/plane-discord',
			'/docs/plane-bridge/integrations/plane-miro',
			'/docs/plane-bridge/integrations/plane-graph',
			'/docs/plane-bridge/integrations/plane-mcp',
			'/docs/plane-bridge/packages/plane-app',
			'/docs/plane-bridge/packages/plane-kit',
		]);
	});

	it('ties an address to its source file, slugs, label and section', () => {
		const keepcanon = docsPages(getProduct('keepcanon')!);
		expect(keepcanon[0]).toEqual({
			file: 'README.md',
			slugs: ['keepcanon'],
			url: '/docs/keepcanon',
			label: 'Overview',
		});
		expect(keepcanon[1]).toEqual({
			file: 'docs/cli.md',
			slugs: ['keepcanon', 'cli'],
			url: '/docs/keepcanon/cli',
			label: 'Commands',
		});
		expect(keepcanon[2]).toEqual({
			file: 'docs/rules.md',
			slugs: ['keepcanon', 'rules'],
			url: '/docs/keepcanon/rules',
			label: 'Rule groups',
		});
		expect(keepcanon[3]).toEqual({
			file: 'docs/workflows.md',
			slugs: ['keepcanon', 'workflows'],
			url: '/docs/keepcanon/workflows',
			label: 'Workflows',
		});
		expect(keepcanon[4]).toEqual({
			file: 'docs/canon-author.md',
			slugs: ['keepcanon', 'canon-author'],
			url: '/docs/keepcanon/canon-author',
			label: 'Your own canon',
		});
		expect(keepcanon[5]).toEqual({
			file: 'GLOSSARY.md',
			slugs: ['keepcanon', 'glossary'],
			url: '/docs/keepcanon/glossary',
			label: 'Glossary',
		});
		expect(keepcanon[6]).toEqual({
			file: 'docs/release.md',
			slugs: ['keepcanon', 'release'],
			url: '/docs/keepcanon/release',
		});
		expect(keepcanon[7]).toEqual({
			file: 'packages/repo-rules/README.md',
			slugs: ['keepcanon', 'packages', 'repo-rules'],
			url: '/docs/keepcanon/packages/repo-rules',
			label: 'repo-rules',
			section: 'packages',
		});
		expect(docsPages(getProduct('canon')!).map((p) => [p.file, p.url, p.label])).toEqual([
			['README.md', '/docs/canon', 'Overview'],
			['docs/release.md', '/docs/canon/release', undefined],
			['packages/oxlint-config/README.md', '/docs/canon/packages/oxlint-config', 'oxlint-config'],
			['packages/tsconfig/README.md', '/docs/canon/packages/tsconfig', 'tsconfig'],
		]);
		expect(docsPages(getProduct('wf-sync')!)).toEqual([
			{
				file: 'apps/wf-sync/README.md',
				slugs: ['wf-sync'],
				url: '/docs/wf-sync',
				label: 'Overview',
			},
		]);
	});

	it('finds no problem in the five maps', () => {
		expect(PRODUCTS.flatMap(mapProblems)).toEqual([]);
	});

	it.each([
		['no first page', { pages: [page('A.md', 'a')] }, 'acme: acme: no first page (empty slug)'],
		[
			'a second first page',
			{ pages: [page('A.md', ''), page('B.md', '')] },
			'acme: B.md: empty slug on a page that is not first',
		],
		[
			'a first page that is not first',
			{ pages: [page('A.md', 'a'), page('B.md', '')] },
			'acme: B.md: empty slug on a page that is not first',
		],
		[
			'a dotted slug',
			{ pages: [page('A.md', ''), page('B.md', 'b.c')] },
			'acme: B.md: slug "b.c" is not lowercase letters, digits and hyphens',
		],
		[
			'a repeated slug',
			{ pages: [page('A.md', ''), page('B.md', 'b'), page('C.md', 'b')] },
			'acme: C.md: slug "b" repeats in its list',
		],
		[
			'a repeated file',
			{ pages: [page('A.md', ''), page('A.md', 'b')] },
			'acme: A.md: file repeats in the map',
		],
		[
			'a file above the repository',
			{ pages: [page('A.md', ''), page('../B.md', 'b')] },
			'acme: ../B.md: file climbs out of the repository',
		],
		[
			'an absolute file',
			{ pages: [page('A.md', ''), page('/B.md', 'b')] },
			'acme: /B.md: file is absolute',
		],
		[
			'a section named as a page',
			{
				pages: [page('A.md', ''), page('B.md', 'b')],
				sections: [{ slug: 'b', title: 'B', pages: [page('C.md', 'c')] }],
			},
			'acme: b: section slug is also the slug of a top-level page',
		],
		[
			'an empty slug in a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('C.md', '')] }],
			},
			'acme: C.md: empty slug in a section',
		],
		[
			'a bad slug of a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 'Bad', title: 'S', pages: [page('C.md', 'c')] }],
			},
			'acme: Bad: slug "Bad" is not lowercase letters, digits and hyphens',
		],
		[
			'a repeated slug in a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('C.md', 'c'), page('D.md', 'c')] }],
			},
			'acme: D.md: slug "c" repeats in its list',
		],
		[
			'a file repeated between a page and a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('A.md', 'c')] }],
			},
			'acme: A.md: file repeats in the map',
		],
	])('names %s', (_name, docs, line) => {
		expect(mapProblems({ slug: 'acme', docs })).toEqual([line]);
	});

	it('writes a problem as product, subject and rule, in that order', () => {
		expect(
			mapProblems({ slug: 'acme', docs: { pages: [page('A.md', ''), page('/B.md', 'b')] } }),
		).toEqual(['acme: /B.md: file is absolute']);
		expect(mapProblems({ slug: 'acme', docs: { pages: [page('A.md', 'a')] } })).toEqual([
			'acme: acme: no first page (empty slug)',
		]);
	});

	it('builds the root address and the address of a source file on the branch', () => {
		expect(docsRoot(ACME)).toBe('/docs/acme');
		expect(editUrl(ACME, 'docs/a.md')).toBe('https://github.com/acme/widgets/blob/main/docs/a.md');
	});
});
