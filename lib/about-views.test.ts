import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AboutPage, { metadata as aboutMetadata } from '@/app/(site)/about/page';
import { About } from '@/components/about';
import { NotFoundPage } from '@/components/not-found-page';
import { SITE } from '@/lib/site';

// The copy is typed here, not read from the component: a change of the text has to touch the test too.
const FIRST =
	'alxwlw writes small open-source tools for people who run their own infrastructure: a toolchain canon for a family of repositories, integrations for Plane, a sync service for Wealthfolio and a web console for coding agents.';
const SECOND =
	'Everything here is MIT-licensed and self-hosted. Each project has a page on this site; the source and the issues live on GitHub.';

function count(html: string, needle: string): number {
	return html.split(needle).length - 1;
}

describe('About', () => {
	const html = renderToStaticMarkup(createElement(About, {}));

	it('opens with the prompt and the heading', () => {
		expect(html).toContain('class="site-prompt"');
		expect(html).toContain('cat about.md');
		expect(html).toContain('<h1>about</h1>');
	});

	it('holds the three paragraphs as written', () => {
		expect(html).toContain(`<p>${FIRST}</p>`);
		expect(html).toContain(`<p>${SECOND}</p>`);
		const third = /<p>(Forks[^]*?)<\/p>/.exec(html)?.[1]?.replace(/<[^>]*>/g, '');
		expect(third).toBe('Forks kept in the open: cannon and wealthfolio.');
		expect(count(html, '<p>')).toBe(3);
	});

	it('links the two forks to their repositories', () => {
		expect(html).toContain('<a href="https://github.com/alxwlw/cannon"');
		expect(html).toContain('>cannon</a>');
		expect(html).toContain('<a href="https://github.com/alxwlw/wealthfolio"');
		expect(html).toContain('>wealthfolio</a>');
	});

	it('links github and the feed, the feed as a plain anchor to the file', () => {
		expect(html).toContain(`<a href="${SITE.github}"`);
		expect(html).toContain('>github</a>');
		// Every outbound link stays in the tab and sends the referrer, which is how GitHub shows visits to a repository.
		expect(html).not.toContain('noreferrer');
		expect(html).not.toContain('target=');
		expect(html).toContain('<a href="/rss.xml">rss</a>');
		// A Next link to a file asks for a page payload of it; the router puts `data-` hints on such links.
		expect(html).not.toContain('data-');
	});

	it('shows a bluesky link only when the site names a bluesky account', () => {
		const before = SITE.bluesky;
		try {
			SITE.bluesky = undefined;
			const without = renderToStaticMarkup(createElement(About, {}));
			expect(without).not.toContain('bluesky');
			expect(without).toContain(`<a href="${SITE.github}">github</a>`);

			SITE.bluesky = 'https://bsky.example/alxwlw';
			const withIt = renderToStaticMarkup(createElement(About, {}));
			expect(withIt).toContain('<a href="https://bsky.example/alxwlw">bluesky</a>');
			expect(withIt).not.toContain('noreferrer');
		} finally {
			SITE.bluesky = before;
		}
	});

	it('is rendered by the route, with the title `about`', () => {
		expect(renderToStaticMarkup(createElement(AboutPage, {}))).toBe(html);
		expect(aboutMetadata.title).toBe('about');
	});
});

describe('NotFoundPage', () => {
	const html = renderToStaticMarkup(createElement(NotFoundPage, {}));

	it('says 404, says what is missing and offers the way home', () => {
		expect(html).toContain('<h1>404</h1>');
		expect(html).toContain('<p>No such file or directory.</p>');
		expect(html).toContain('href="/"');
		expect(html).toContain('class="site-btn site-btn-ghost"');
		expect(html).toContain('>cd ~</a>');
	});
});
