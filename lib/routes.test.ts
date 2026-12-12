import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { docsRoutes } from './docs-map';
import { PRODUCTS } from './products';
import { expectedRoutes, SEARCH_INDEX_PATH, STATIC_ROUTES } from './routes';

// A directory that does not exist is an empty blog, whatever `content/blog` holds while a post is being tried.
const NO_BLOG = 'no-such-blog-directory';

describe('expectedRoutes', () => {
	it('expects the catalogue and one page per product, and no other product page', () => {
		const routes = expectedRoutes(NO_BLOG);
		expect(routes).toContain('/projects');
		expect(routes.filter((r) => r.startsWith('/projects/'))).toEqual(
			PRODUCTS.map((p) => `/projects/${p.slug}`),
		);
	});

	it('keeps the static pages and adds the product pages after them', () => {
		const routes = expectedRoutes(NO_BLOG);
		expect(routes.slice(0, STATIC_ROUTES.length)).toEqual(STATIC_ROUTES);
		expect(STATIC_ROUTES).toContain('/');
		expect(routes).toHaveLength(
			STATIC_ROUTES.length + PRODUCTS.length + docsRoutes(PRODUCTS).length,
		);
	});
});

describe('expectedRoutes of the blog', () => {
	it('expects the list and the feed, with no post page for an empty blog', () => {
		const routes = expectedRoutes(NO_BLOG);
		expect(routes).toContain('/blog');
		expect(routes).toContain('/rss.xml');
		expect(routes.filter((r) => r.startsWith('/blog/'))).toEqual([]);
	});

	it('adds a page for each published post of the directory and none for a draft', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'routes-blog-'));
		try {
			const mdx = (extra: string) => `---\ntitle: T\n${extra}---\n`;
			await writeFile(join(dir, 'b.mdx'), mdx(''));
			await writeFile(join(dir, 'a.mdx'), mdx(''));
			await writeFile(join(dir, 'd.mdx'), mdx('draft: true\n'));
			expect(expectedRoutes(dir).filter((r) => r.startsWith('/blog/'))).toEqual([
				'/blog/a',
				'/blog/b',
			]);
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});
});

describe('expectedRoutes of the docs', () => {
	it('expects the docs entry page and every page of the docs maps', () => {
		const routes = expectedRoutes(NO_BLOG);
		expect(routes).toContain('/docs');
		expect(routes).toEqual(expect.arrayContaining(docsRoutes(PRODUCTS)));
	});
});

describe('STATIC_ROUTES', () => {
	it('expects every static page of the site', () => {
		expect(STATIC_ROUTES).toEqual([
			'/',
			'/about',
			'/privacy',
			'/projects',
			'/blog',
			'/docs',
			'/rss.xml',
			'/search.json',
		]);
	});

	it('expects the search index as a file', () => {
		expect(SEARCH_INDEX_PATH).toBe('/search.json');
		expect(expectedRoutes(NO_BLOG)).toContain('/search.json');
	});
});
