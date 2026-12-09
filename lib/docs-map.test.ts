import { describe, expect, it } from 'vitest';

import { docsPages, docsRoot, docsRoutes, editUrl, mapProblems } from './docs-map';
import { getProduct, PRODUCTS } from './products';

const ACME = { slug: 'acme', repo: 'acme/widgets', branch: 'main' };
const page = (file: string, slug: string) => ({ file, slug });

describe('docs maps', () => {
	it('gives every page of the four maps its address, in the order of the list and of each map', () => {
		expect(docsRoutes(PRODUCTS)).toEqual([
			'/docs/cc-switch-web',
			'/docs/cc-switch-web/deploy',
			'/docs/stack',
			'/docs/stack/glossary',
			'/docs/stack/release',
			'/docs/stack/packages/oxlint-config',
			'/docs/stack/packages/repo-rules',
			'/docs/stack/packages/tsconfig',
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
		const stack = docsPages(getProduct('stack')!);
		expect(stack[0]).toEqual({
			file: 'README.md',
			slugs: ['stack'],
			url: '/docs/stack',
			label: 'Overview',
		});
		expect(stack[2]).toEqual({
			file: 'docs/release.md',
			slugs: ['stack', 'release'],
			url: '/docs/stack/release',
		});
		expect(stack[5]).toEqual({
			file: 'packages/tsconfig/README.md',
			slugs: ['stack', 'packages', 'tsconfig'],
			url: '/docs/stack/packages/tsconfig',
			label: 'tsconfig',
			section: 'packages',
		});
		expect(docsPages(getProduct('wf-sync')!)).toEqual([
			{
				file: 'apps/wf-sync/README.md',
				slugs: ['wf-sync'],
				url: '/docs/wf-sync',
				label: 'Overview',
			},
		]);
	});

	it('finds no problem in the four maps', () => {
		expect(PRODUCTS.flatMap(mapProblems)).toEqual([]);
	});

	it.each([
		['no first page', { pages: [page('A.md', 'a')] }, 'acme'],
		['a second first page', { pages: [page('A.md', ''), page('B.md', '')] }, 'B.md'],
		['a first page that is not first', { pages: [page('A.md', 'a'), page('B.md', '')] }, 'B.md'],
		['a dotted slug', { pages: [page('A.md', ''), page('B.md', 'b.c')] }, 'B.md'],
		[
			'a repeated slug',
			{ pages: [page('A.md', ''), page('B.md', 'b'), page('C.md', 'b')] },
			'C.md',
		],
		['a repeated file', { pages: [page('A.md', ''), page('A.md', 'b')] }, 'A.md'],
		['a file above the repository', { pages: [page('A.md', ''), page('../B.md', 'b')] }, '../B.md'],
		['an absolute file', { pages: [page('A.md', ''), page('/B.md', 'b')] }, '/B.md'],
		[
			'a section named as a page',
			{
				pages: [page('A.md', ''), page('B.md', 'b')],
				sections: [{ slug: 'b', title: 'B', pages: [page('C.md', 'c')] }],
			},
			'b',
		],
		[
			'an empty slug in a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('C.md', '')] }],
			},
			'C.md',
		],
		[
			'a bad slug of a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 'Bad', title: 'S', pages: [page('C.md', 'c')] }],
			},
			'Bad',
		],
		[
			'a repeated slug in a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('C.md', 'c'), page('D.md', 'c')] }],
			},
			'D.md',
		],
		[
			'a file repeated between a page and a section',
			{
				pages: [page('A.md', '')],
				sections: [{ slug: 's', title: 'S', pages: [page('A.md', 'c')] }],
			},
			'A.md',
		],
	])('names %s', (_name, docs, value) => {
		const problems = mapProblems({ slug: 'acme', docs });
		expect(problems).toHaveLength(1);
		expect(problems[0]).toContain('acme');
		expect(problems[0]).toContain(value);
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
