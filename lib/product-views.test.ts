import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import ProjectsPage from '@/app/(site)/projects/page';
import { Home } from '@/components/home';
import { ProductCard } from '@/components/product-card';
import { ProductGrid } from '@/components/product-grid';
import { ProductPage } from '@/components/product-page';
import { ProductVisual } from '@/components/product-visual';
import { getProduct, type Product, PRODUCTS, repoUrl } from '@/lib/products';

function product(slug: string): Product {
	const found = getProduct(slug);
	if (!found) throw new Error(`no product ${slug}`);
	return found;
}

/** The markup with the wrappers that keep a flag whole taken off: the commands read as written. */
function unwrapped(html: string): string {
	return html.replaceAll(/<span class="site-term-flag">([^<]*)<\/span>/g, '$1');
}

function count(html: string, needle: string): number {
	return html.split(needle).length - 1;
}

const cc = product('cc-switch-web');
const keepcanon = product('keepcanon');
const canon = product('canon');
const wf = product('wf-sync');
const bridge = product('plane-bridge');

describe('ProductVisual', () => {
	it('draws a screenshot as an image with its size, its text and lazy loading', () => {
		const html = renderToStaticMarkup(
			createElement(ProductVisual, { product: cc, placement: 'card' }),
		);
		expect(html).toContain('src="/projects/cc-switch-web.png"');
		// No image service in a static export: the file is not rewritten to a resized variant.
		expect(html).not.toContain('srcSet');
		expect(html).toContain('alt="The cc-switch-web console, Claude Code providers"');
		expect(html).toContain('width="1440"');
		expect(html).toContain('height="900"');
		expect(html).toContain('loading="lazy"');
		expect(html).not.toContain('role="group"');
	});

	it('says which edge of the picture is shown', () => {
		const top = renderToStaticMarkup(
			createElement(ProductVisual, { product: cc, placement: 'card' }),
		);
		const bottom = renderToStaticMarkup(
			createElement(ProductVisual, { product: bridge, placement: 'card' }),
		);
		expect(top).toContain('data-focus="top"');
		expect(top).not.toContain('data-focus="bottom"');
		expect(bottom).toContain('data-focus="bottom"');
		expect(bottom).not.toContain('data-focus="top"');
	});

	it('draws a terminal product as a named terminal and no image', () => {
		const html = unwrapped(
			renderToStaticMarkup(createElement(ProductVisual, { product: keepcanon, placement: 'card' })),
		);
		expect(html).toContain('role="group"');
		expect(html).toContain('aria-label="keepcanon commands"');
		expect(html).toContain(
			'bunx keepcanon create acme-canon --package @acme/canon --command acme --repo acme/canon',
		);
		expect(html).not.toContain('<img');
	});

	it('puts a terminal in the card variant in a card and in the plain one on a page', () => {
		const card = renderToStaticMarkup(
			createElement(ProductVisual, { product: keepcanon, placement: 'card' }),
		);
		const page = renderToStaticMarkup(
			createElement(ProductVisual, { product: keepcanon, placement: 'page' }),
		);
		expect(card).toContain('site-term-card');
		expect(page).not.toContain('site-term-card');
	});

	it('frames a screenshot on a page in a window and in a card in a plain frame', () => {
		const card = renderToStaticMarkup(
			createElement(ProductVisual, { product: cc, placement: 'card' }),
		);
		const page = renderToStaticMarkup(
			createElement(ProductVisual, { product: cc, placement: 'page' }),
		);
		expect(page).toContain('<div class="site-window-chrome" aria-hidden="true">');
		expect(card).not.toContain('site-window-chrome');
	});
});

describe('ProductCard', () => {
	const card = (p: Product) => renderToStaticMarkup(createElement(ProductCard, { product: p }));

	it('takes four columns for a screenshot and two for a terminal', () => {
		expect(card(cc)).toContain('site-span-4');
		expect(card(bridge)).toContain('site-span-4');
		expect(card(keepcanon)).toContain('site-span-2');
		expect(card(canon)).toContain('site-span-2');
		expect(card(wf)).toContain('site-span-2');
		expect(card(cc)).not.toContain('site-span-2');
		expect(card(keepcanon)).not.toContain('site-span-4');
	});

	it('leads to the product page by the name and to the docs by `docs →`', () => {
		const html = card(wf);
		expect(html).toMatch(/<a [^>]*href="\/projects\/wf-sync"[^>]*>wf-sync<\/a>/);
		expect(html).toMatch(/<a [^>]*href="\/docs\/wf-sync"[^>]*>docs →<\/a>/);
		expect(card(keepcanon)).toMatch(/<a [^>]*href="\/docs\/keepcanon"[^>]*>docs →<\/a>/);
		expect(html).not.toContain('noreferrer');
		expect(count(html, '<a ')).toBe(2);
	});

	it('shows the tagline and one label per tag', () => {
		const html = card(keepcanon);
		expect(html).toContain(keepcanon.tagline);
		expect(html).toContain('<span class="site-tag">MIT</span>');
		expect(html).toContain('<span class="site-tag">CLI</span>');
		expect(count(html, 'site-tag"')).toBe(2);
	});
});

describe('card as a link', () => {
	it('makes the whole card a link to the product page', () => {
		const html = renderToStaticMarkup(createElement(ProductCard, { product: wf }));
		// The class carries the rule that stretches the name over the card.
		expect(html).toMatch(/<a [^>]*class="site-card-link"[^>]*href="\/projects\/wf-sync"/);
		expect(html).not.toMatch(/<a [^>]*href="https:[^>]*class="site-card-link"/);
	});
});

describe('ProductGrid', () => {
	it('has one card per product in the order of the list', () => {
		const html = renderToStaticMarkup(createElement(ProductGrid));
		const hrefs = [...html.matchAll(/href="(\/projects\/[^"]+)"/g)].map((m) => m[1]);
		expect(hrefs).toEqual(PRODUCTS.map((p) => `/projects/${p.slug}`));
	});

	it('fills every row of six columns: a card that does not fit the rest of a row takes that rest', () => {
		const html = renderToStaticMarkup(createElement(ProductGrid));
		const spans = [...html.matchAll(/site-span-(\d)/g)].map((m) => Number(m[1]));
		// cc-switch-web + keepcanon, then canon + wf-sync + plane-bridge.
		expect(spans).toEqual([4, 2, 2, 2, 2]);
	});
});

describe('home page', () => {
	const html = renderToStaticMarkup(createElement(Home, { posts: [] }));

	it('opens with whoami, the statement and a blinking cursor hidden from a screen reader', () => {
		expect(html).toContain('whoami');
		expect(html).toContain(
			'alxwlw builds small open-source tools for people who run their own infrastructure.',
		);
		expect(html).toContain('<span class="site-cursor" aria-hidden="true"></span>');
		expect(html).toContain('MIT-licensed, self-hosted projects, each documented here.');
	});

	it('gives browse projects the primary look', () => {
		expect(html).toMatch(/<a [^>]*class="site-btn site-btn-primary"[^>]*>browse projects<\/a>/);
	});

	it('has the buttons to the catalogue and to the docs, in that order, and lists the five products', () => {
		expect(html).toMatch(/<a [^>]*href="\/projects"[^>]*>browse projects<\/a>/);
		expect(html).toMatch(
			/href="\/projects"[^>]*>browse projects<.*href="\/docs"[^>]*>read the docs</s,
		);
		expect(html).toMatch(
			/<a [^>]*class="site-btn site-btn-ghost"[^>]*href="\/docs"[^>]*>read the docs<\/a>|<a [^>]*href="\/docs"[^>]*class="site-btn site-btn-ghost"[^>]*>read the docs<\/a>/,
		);
		expect(html).toContain('ls projects/');
		for (const p of PRODUCTS) expect(html).toContain(`href="/projects/${p.slug}"`);
		expect(count(html, '<h1')).toBe(1);
	});
});

describe('catalogue page', () => {
	const html = renderToStaticMarkup(createElement(ProjectsPage));

	it('has the prompt, the heading and the grid', () => {
		expect(html).toContain('ls projects/');
		expect(html).toMatch(/<h1[^>]*>projects<\/h1>/);
		for (const p of PRODUCTS) expect(html).toContain(`href="/projects/${p.slug}"`);
	});
});

describe('product page', () => {
	const page = (p: Product) => renderToStaticMarkup(createElement(ProductPage, { product: p }));

	it('links a part to its docs in the same tab, with no referrer opt-out', () => {
		const html = page(bridge);
		const parts = html.slice(html.indexOf('data-section="parts"'));
		const names = ['plane-hooks', 'plane-discord', 'plane-miro', 'plane-graph', 'plane-mcp'];
		const links = [...parts.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)];
		expect(links.map((m) => [m[1], m[2]])).toEqual(
			names.map((n) => [`/docs/plane-bridge/integrations/${n}`, n]),
		);
		expect(bridge.parts!.items.map((part) => part.name)).toEqual(names);
		expect(parts).not.toContain('noreferrer');
		expect(parts).not.toContain('target=');
		expect(count(parts, '<span class="site-more">docs →</span>')).toBe(5);
	});

	it('lays the parts out as cards of the parts section', () => {
		const html = page(bridge);
		expect(html).toContain('<div class="site-grid site-parts">');
		expect(count(html, '<article class="site-card site-part">')).toBe(5);
	});

	it('shows the path, the name, the lede and both buttons', () => {
		const html = page(keepcanon);
		expect(html).toContain('~/projects/keepcanon');
		expect(html).toMatch(/<h1[^>]*>keepcanon<\/h1>/);
		expect(html).toContain(keepcanon.lede);
		expect(html).toMatch(/<a [^>]*href="\/docs\/keepcanon"[^>]*>get started<\/a>/);
		expect(html).not.toMatch(/get started<span aria-hidden="true">↗<\/span>/);
		expect(html).toMatch(
			new RegExp(
				`<a [^>]*href="${repoUrl(keepcanon)}"[^>]*>github<span aria-hidden="true">↗</span>`,
			),
		);
		expect(html).not.toContain('noreferrer');
		expect(count(html, '<span aria-hidden="true">↗</span>')).toBe(1);
	});

	it('names the install steps and shows them in a terminal', () => {
		const html = unwrapped(page(wf));
		expect(html).toContain('aria-label="wf-sync install"');
		expect(html).toContain('docker compose run --rm wf-sync dry-run');
		expect(html).toContain('config.yaml: keep the connectors you use');
	});

	it('joins the tags with a dot and puts the note last', () => {
		expect(page(bridge)).toContain('MIT · self-hosted · Plane Cloud and Commercial Edition');
		expect(page(keepcanon)).toContain('MIT · CLI<');
		expect(page(keepcanon)).not.toContain('MIT · CLI ·');
	});

	it('has the parts block only for a product that has parts', () => {
		const html = page(bridge);
		expect(count(html, 'data-section="parts"')).toBe(1);
		expect(html).toContain('ls apps/');
		for (const part of bridge.parts!.items) {
			expect(html).toContain(`href="${part.href}"`);
			expect(html).toContain(part.summary.replaceAll('"', '&quot;'));
		}
		expect(count(page(wf), 'data-section="parts"')).toBe(0);
		expect(page(wf)).not.toContain('ls apps/');
		expect(count(page(keepcanon), 'data-section="parts"')).toBe(0);
	});

	it('has the legal line only for a product that has one', () => {
		const html = page(bridge);
		expect(count(html, 'data-section="legal"')).toBe(1);
		expect(html).toContain(bridge.legal!);
		expect(page(wf)).not.toContain('data-section="legal"');
		expect(page(cc)).not.toContain('data-section="legal"');
	});

	it('adds a block when the data gets one and drops it when the data loses it', () => {
		const withLegal = page({ ...wf, legal: 'A made-up line for the test.' });
		expect(withLegal).toContain('data-section="legal"');
		expect(withLegal).toContain('A made-up line for the test.');
		const bare = page({ ...bridge, parts: undefined, legal: undefined, note: undefined });
		expect(bare).not.toContain('data-section');
		expect(bare).not.toContain('Plane Cloud');
	});

	it('shows the picture of the product', () => {
		expect(page(bridge)).toContain('src="/projects/plane-bridge.png"');
		expect(page(bridge)).toContain('data-focus="bottom"');
	});

	it('draws one terminal for a product whose picture is a terminal: the install block', () => {
		for (const product of [keepcanon, canon, wf]) {
			const html = page(product);
			expect(count(html, 'role="group"')).toBe(1);
			expect(html).toContain(`aria-label="${product.name} install"`);
			expect(html).not.toContain(`${product.name} commands`);
		}
		expect(count(page(keepcanon), 'keepcanon create')).toBe(1);
		expect(count(page(canon), 'npx stack sync')).toBe(1);
		expect(count(page(wf), 'docker compose up -d')).toBe(1);
		expect(count(unwrapped(page(wf)), 'docker compose run --rm wf-sync dry-run')).toBe(1);
	});

	it('keeps the picture and the install block of a product with a screenshot', () => {
		for (const product of [bridge, cc]) {
			const html = page(product);
			expect(html).toContain(`src="${(product.visual as { src: string }).src}"`);
			expect(count(html, 'role="group"')).toBe(1);
			expect(html).toContain(`aria-label="${product.name} install"`);
		}
	});
});
