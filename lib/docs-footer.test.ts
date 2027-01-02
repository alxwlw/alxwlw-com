import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import SiteLayout from '@/app/(site)/layout';
import DocsPageRoute from '@/app/docs/[...slug]/page';
import NotFound from '@/app/not-found';
import { DocsIndex } from '@/components/docs-index';
import { PRODUCTS } from '@/lib/products';

// The built collection does not exist in a unit test: the page it would load is a stub with a marked body.
vi.mock('@/lib/docs-collection', () => ({
	docsPage: () => ({
		title: 'A page',
		toc: [],
		product: { repo: 'acme/widgets', branch: 'main' },
		file: 'docs/a.md',
		body: () => createElement('p', { id: 'body-marker' }, 'the page body'),
	}),
	docsParams: () => [],
}));

// The docs shell needs the Next router and the Fumadocs contexts, which a unit test has no app for: the
// page container keeps its children, and the previous/next navigation is a marked stand-in.
vi.mock('fumadocs-ui/layouts/docs/page', () => ({
	DocsPage: ({ children, footer }: { children: ReactNode; footer?: { children?: ReactNode } }) =>
		createElement(
			'article',
			null,
			children,
			createElement('nav', { id: 'prev-next' }, 'previous next'),
			footer?.children,
		),
	DocsBody: ({ children }: { children: ReactNode }) => createElement('div', null, children),
	DocsTitle: ({ children }: { children: ReactNode }) => createElement('h1', null, children),
}));

vi.mock('fumadocs-ui/layouts/home', () => ({
	HomeLayout: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}));

const FOOT = '<footer class="site-foot">';
const count = (html: string, needle: string) => html.split(needle).length - 1;

async function docsPageHtml() {
	const element = await DocsPageRoute({ params: Promise.resolve({ slug: ['keepcanon'] }) });
	return renderToStaticMarkup(element);
}

describe('a docs page', () => {
	it('renders one site footer with the privacy link', async () => {
		const html = await docsPageHtml();
		expect(count(html, FOOT)).toBe(1);
		const footer = html.slice(html.indexOf(FOOT), html.indexOf('</footer>'));
		expect(footer).toContain('href="/privacy"');
	});

	it('puts the footer after the page body and the previous/next navigation', async () => {
		const html = await docsPageHtml();
		expect(html.indexOf('id="body-marker"')).toBeGreaterThan(-1);
		expect(html.indexOf('id="body-marker"')).toBeLessThan(html.indexOf('<footer'));
		expect(html.indexOf('id="prev-next"')).toBeLessThan(html.indexOf('<footer'));
	});
});

describe('the pages that already had the footer', () => {
	it('still render exactly one: a site page, the docs index and the 404 page', () => {
		const sitePage = renderToStaticMarkup(
			createElement(SiteLayout, null, createElement('main', null, 'a page')),
		);
		expect(count(sitePage, FOOT)).toBe(1);

		const docsIndex = renderToStaticMarkup(
			createElement(SiteLayout, null, createElement(DocsIndex, { products: PRODUCTS })),
		);
		expect(count(docsIndex, FOOT)).toBe(1);

		expect(count(renderToStaticMarkup(createElement(NotFound, {})), FOOT)).toBe(1);
	});
});
