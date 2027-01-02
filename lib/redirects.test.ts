import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { docsPages } from './docs-map';
import { getProduct } from './products';
import { expectedRoutes } from './routes';

interface Rule {
	source: string;
	destination: string;
	code: string;
}

// The static assets of the worker apply this file before they look for a file of the export.
const RULES: readonly Rule[] = readFileSync('public/_redirects', 'utf8')
	.split('\n')
	.map((line) => line.trim())
	.filter((line) => line !== '' && !line.startsWith('#'))
	.map((line) => {
		const [source = '', destination = '', code = '', ...rest] = line.split(/\s+/);
		expect(rest).toEqual([]);
		return { source, destination, code };
	});

/** As Cloudflare reads the file: the first rule that matches wins, and a final `*` becomes `:splat`. */
function follow(path: string): { to: string; code: string } | undefined {
	for (const { source, destination, code } of RULES) {
		if (source.endsWith('*')) {
			const prefix = source.slice(0, -1);
			if (path.startsWith(prefix)) {
				return { to: destination.replace(':splat', path.slice(prefix.length)), code };
			}
		} else if (path === source) return { to: destination, code };
	}
	return undefined;
}

describe('the redirects from the former name of keepcanon', () => {
	it.each([
		['/docs/stack', '/docs/keepcanon'],
		['/docs/stack/', '/docs/keepcanon'],
		['/projects/stack', '/projects/keepcanon'],
		['/projects/stack/', '/projects/keepcanon'],
		['/docs/stack/packages/repo-rules', '/docs/keepcanon/packages/repo-rules'],
		['/docs/stack/no/such/page', '/docs/keepcanon/no/such/page'],
	])('sends %s to %s for good', (from, to) => {
		expect(follow(from)).toStrictEqual({ to, code: '301' });
	});

	it('leaves an address that only begins like the former name', () => {
		expect(follow('/docs/stacked')).toBeUndefined();
	});

	// `follow` knows exact sources and a final `*`; Cloudflare also reads `:name` and a `*` elsewhere.
	it('has no source that the tests here would read differently from Cloudflare', () => {
		const sources = RULES.map((rule) => rule.source);
		expect(sources.filter((source) => !/^[^:*]*\*?$/.test(source))).toStrictEqual([]);
	});

	it('sends the former address of every page of the product to that page', () => {
		const urls = docsPages(getProduct('keepcanon')!).map((page) => page.url);
		expect(urls).toContain('/docs/keepcanon/packages/repo-rules');
		const former = urls.map((url) => url.replace('/docs/keepcanon', '/docs/stack'));
		expect(former.map((path) => follow(path))).toStrictEqual(
			urls.map((to) => ({ to, code: '301' })),
		);
	});

	it('takes no page of the site away', () => {
		const pages = expectedRoutes();
		expect(pages).toContain('/docs/canon');
		expect(pages.filter((path) => follow(path) !== undefined)).toStrictEqual([]);
	});

	// Cloudflare asks for this order in the file.
	it('lists every rule with a splat after the exact ones', () => {
		const splats = RULES.map((rule) => rule.source.includes('*'));
		expect(splats).toContain(true);
		expect(splats).toStrictEqual(splats.toSorted((a, b) => Number(a) - Number(b)));
	});
});
