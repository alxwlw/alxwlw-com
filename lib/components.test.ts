import { readFileSync } from 'node:fs';

import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ButtonLink } from '@/components/button-link';
import { Footer } from '@/components/footer';
import { Prompt } from '@/components/prompt';
import { TerminalBlock } from '@/components/terminal-block';
import { baseOptions } from '@/lib/layout.shared';
import { SITE } from '@/lib/site';

function link(props: { external?: boolean; small?: boolean; variant?: 'primary' | 'ghost' }) {
	// The label goes in as the child; the cast leaves `children` out of the props object.
	const given = {
		href: props.external ? 'https://example.org/x' : '/about',
		variant: 'primary',
		...props,
	} as ComponentProps<typeof ButtonLink>;
	return renderToStaticMarkup(createElement(ButtonLink, given, 'label'));
}

describe('ButtonLink', () => {
	it('marks an external link and leaves an internal one plain', () => {
		const external = link({ external: true });
		expect(external).toContain('href="https://example.org/x"');
		expect(external).not.toContain('noreferrer');
		expect(external).not.toContain('target=');
		expect(external).toMatch(/<span aria-hidden="true">↗<\/span>/);

		const internal = link({});
		expect(internal).toContain('href="/about"');
		expect(internal).not.toContain('rel=');
		expect(internal).not.toContain('↗');
	});

	it('sets the variant class and adds the compact size only for `small`', () => {
		expect(link({ variant: 'primary' })).toContain('class="site-btn site-btn-primary"');
		expect(link({ variant: 'ghost' })).toContain('class="site-btn site-btn-ghost"');
		expect(link({ variant: 'ghost', small: true })).toContain(
			'class="site-btn site-btn-ghost site-btn-small"',
		);
		expect(link({ variant: 'ghost', external: true, small: true })).toContain('site-btn-small');
	});
});

describe('TerminalBlock', () => {
	const html = renderToStaticMarkup(
		createElement(TerminalBlock, {
			label: 'install steps',
			lines: [
				{ kind: 'comment', text: '# first' },
				{ kind: 'command', text: 'run it' },
				{ kind: 'output', text: 'done' },
			],
		}),
	);

	it('starts a command line with the prompt sign and dims a comment', () => {
		expect(html).toContain(
			'<span data-kind="command"><span class="site-term-command-sign">$</span> run it',
		);
		expect(html).toContain('<span class="site-term-comment"># first</span>');
		// An output line is plain: no sign, no dimming.
		expect(html).toContain('<span data-kind="output">done');
		expect(html).not.toContain('$</span> done');
		expect(html.match(/site-term-command-sign/g)).toHaveLength(1);
		expect(html.match(/site-term-comment/g)).toHaveLength(1);
	});

	it('keeps a long flag of a command in one piece, and nothing else', () => {
		const flags = renderToStaticMarkup(
			createElement(TerminalBlock, {
				label: 'a',
				lines: [
					{ kind: 'command', text: 'make it --dry-run -d a-b --repo x' },
					{ kind: 'output', text: 'done --quietly' },
				],
			}),
		);
		expect(
			[...flags.matchAll(/<span class="site-term-flag">([^<]*)<\/span>/g)].map((m) => m[1]),
		).toEqual(['--dry-run', '--repo']);
		expect(flags.replaceAll(/<[^>]*>/g, '')).toContain('$ make it --dry-run -d a-b --repo x');
		expect(readFileSync('app/global.css', 'utf8')).toMatch(
			/\.site-term-flag\s*\{\s*white-space:\s*nowrap;\s*\}/,
		);
	});

	it('names the block with its label', () => {
		expect(html).toContain('role="group"');
		expect(html).toContain('aria-label="install steps"');
	});

	it('is a window unless it is asked to sit in a card', () => {
		const lines = [{ kind: 'output', text: 'x' }] as const;
		const plain = renderToStaticMarkup(createElement(TerminalBlock, { lines, label: 'a' }));
		const card = renderToStaticMarkup(
			createElement(TerminalBlock, { lines, label: 'a', variant: 'card' }),
		);
		expect(plain).toContain('class="site-term"');
		expect(plain).not.toContain('site-term-card');
		expect(card).toContain('class="site-term site-term-card"');
	});
});

describe('Prompt', () => {
	it('hides the prompt sign from a screen reader and keeps the command', () => {
		const html = renderToStaticMarkup(createElement(Prompt, { command: 'whoami' }));
		expect(html).toContain('<span class="site-prompt-sign" aria-hidden="true">$</span>');
		expect(html).toMatch(/<\/span> whoami<\/p>$/);
	});
});

describe('Footer', () => {
	it('puts the feed link first, before github', () => {
		const html = renderToStaticMarkup(createElement(Footer));
		expect(html).toContain('<a href="/rss.xml">rss</a>');
		expect(html.indexOf('href="/rss.xml"')).toBeLessThan(html.indexOf(`href="${SITE.github}"`));
		expect(html.indexOf('<a')).toBe(html.indexOf('<a href="/rss.xml"'));
		expect(html).not.toContain('noreferrer');
	});

	it('shows bluesky only when the site has it', () => {
		const before = SITE.bluesky;
		try {
			SITE.bluesky = undefined;
			const without = renderToStaticMarkup(createElement(Footer));
			expect(without).not.toContain('bluesky');
			expect(without).toContain(`href="${SITE.github}"`);
			expect(without).toContain('© alxwlw');

			SITE.bluesky = 'https://bsky.example/alxwlw';
			const withIt = renderToStaticMarkup(createElement(Footer));
			expect(withIt).toContain('href="https://bsky.example/alxwlw"');
			expect(withIt).toContain('>bluesky<');
			expect(withIt).not.toContain('noreferrer');
			expect(withIt.indexOf('>bluesky<')).toBeLessThan(withIt.indexOf('href="/privacy"'));
		} finally {
			SITE.bluesky = before;
		}
	});

	it('links the privacy page last, before the copyright', () => {
		const html = renderToStaticMarkup(createElement(Footer));
		expect(html).toContain('<a href="/privacy">privacy</a>');
		expect(html.indexOf(`href="${SITE.github}"`)).toBeLessThan(html.indexOf('href="/privacy"'));
		expect(html.indexOf('href="/privacy"')).toBeLessThan(html.indexOf('© alxwlw'));
	});
});

describe('baseOptions', () => {
	it('carries the brand, then the projects, docs, blog, about and github links in that order', () => {
		const options = baseOptions();
		const title = renderToStaticMarkup(options.nav?.title as never);
		expect(title).toContain('<span class="site-brand-path">~/</span>alxwlw');

		expect(options.links).toHaveLength(5);
		// A secondary item joins the right-hand group of the header, where the mock-up keeps the whole link set.
		expect(options.links?.[0]).toMatchObject({
			text: 'projects',
			url: '/projects',
			secondary: true,
		});
		expect(options.links?.[1]).toMatchObject({ text: 'docs', url: '/docs', secondary: true });
		expect(options.links?.[2]).toMatchObject({ text: 'blog', url: '/blog', secondary: true });
		expect(options.links?.[3]).toMatchObject({ text: 'about', url: '/about', secondary: true });
		const item = options.links?.[4];
		expect(item).toMatchObject({ type: 'custom', secondary: true });
		const html = renderToStaticMarkup(item && 'children' in item ? item.children : null);
		expect(html).toContain(`href="${SITE.github}"`);
		expect(html).not.toContain('noreferrer');
		expect(html).toContain('site-btn-small');
	});
});
