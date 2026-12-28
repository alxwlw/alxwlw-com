import { readFileSync } from 'node:fs';

import { type ComponentProps, createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import SiteLayout from '@/app/(site)/layout';
import NotFound from '@/app/not-found';
import { SiteShell } from '@/components/site-shell';
import { ROOT_METADATA as metadata } from '@/lib/root-metadata';
import { SITE } from '@/lib/site';

describe('root metadata', () => {
	it('describes the site for link previews and points readers at the feed', () => {
		expect(metadata.openGraph).toMatchObject({ siteName: 'alxwlw', type: 'website' });
		// A page inherits the root's openGraph: a root url would make every page preview as the home page.
		expect(metadata.openGraph).not.toHaveProperty('url');
		expect(metadata.twitter).toMatchObject({ card: 'summary' });
		expect(metadata.alternates?.types).toEqual({ 'application/rss+xml': '/rss.xml' });
	});

	it('keeps the title template', () => {
		expect(metadata.title).toEqual({ default: 'alxwlw', template: '%s · alxwlw' });
		expect(metadata.description).toBe(SITE.description);
		expect(String(metadata.metadataBase)).toBe('https://alxwlw.com/');
	});
});

describe('the root layout', () => {
	it('exports the root metadata', () => {
		const source = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
		expect(source).toContain('export const metadata = ROOT_METADATA;');
	});
});

describe('the search of the docs', () => {
	it('serves the search index statically from the docs source and points the search dialog at it', () => {
		// A line counts only when it stands on its own, with indentation before it: not inside a comment.
		const live = (source: string, line: string) =>
			new RegExp(`^[ \\t]*${line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(source);
		const route = readFileSync(new URL('../app/search.json/route.ts', import.meta.url), 'utf8');
		expect(live(route, "export const dynamic = 'force-static';")).toBe(true);
		expect(live(route, 'export const { staticGET: GET } = createFromSource(docsSource);')).toBe(
			true,
		);
		const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
		expect(
			live(
				layout,
				'search={{ SearchDialog: StaticSearchDialog, options: { api: SEARCH_INDEX_PATH } }}',
			),
		).toBe(true);
		expect(layout).not.toContain('enabled: false');
	});
});

describe('the 404 page', () => {
	it('is titled `Not found`, in the shell', () => {
		const source = readFileSync(new URL('../app/not-found.tsx', import.meta.url), 'utf8');
		expect(source).toContain("export const metadata: Metadata = { title: 'Not found' };");
	});
});

// The cast leaves `children` out of the props object: it goes in as the child.
type ShellProps = ComponentProps<typeof SiteShell>;

// HomeLayout needs the Next router, which a unit test has no app for: it is replaced by a bare wrapper
// that keeps its children and shows that it got the header options.
vi.mock('fumadocs-ui/layouts/home', () => ({
	HomeLayout: ({ children, nav }: { children: ReactNode; nav?: unknown }) =>
		createElement('div', { 'data-layout': nav ? 'with-header' : 'bare' }, children),
}));

describe('SiteShell', () => {
	const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
	const shell = (children: ReactNode) =>
		renderToStaticMarkup(createElement(SiteShell, {} as ShellProps, children));

	it('wraps its children in the header layout, the content area and the footer, in that order', () => {
		const html = shell(createElement('main', { id: 'probe' }, 'the page'));
		expect(html).toMatch(
			/^<div data-layout="with-header"><div class="site-wrap"><div class="site-content"><main id="probe">the page<\/main><\/div><footer class="site-foot">/,
		);
		expect(html).toContain('<a href="/rss.xml">rss</a>');
		expect(html.endsWith('</footer></div></div>')).toBe(true);
	});

	it('is what the layout of the site pages renders around the page', () => {
		const html = renderToStaticMarkup(
			createElement(SiteLayout, {} as ShellProps, createElement('main', { id: 'page' }, 'a page')),
		);
		expect(html).toContain('<div class="site-content"><main id="page">a page</main></div>');
		expect(html).toContain('<footer class="site-foot">');
	});

	it('is what the 404 page renders around its text, with the way home', () => {
		const html = renderToStaticMarkup(createElement(NotFound, {}));
		expect(html).toContain('<h1>404</h1>');
		expect(html).toContain('<p>No such file or directory.</p>');
		expect(html).toContain('>cd ~</a>');
		expect(html).toContain('<footer class="site-foot">');
		expect(html.indexOf('<h1>404</h1>')).toBeLessThan(html.indexOf('<footer'));
	});

	it('uses one shell for both, not a second copy of the layout', () => {
		expect(read('app/(site)/layout.tsx')).not.toContain('HomeLayout');
		expect(read('app/not-found.tsx')).not.toContain('HomeLayout');
	});
});
