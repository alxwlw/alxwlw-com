import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../app/global.css', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');

/** The body of the first rule whose selector is exactly `selector`. */
function block(source: string, selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(source);
	if (!match) throw new Error(`no rule for ${selector}`);
	return match[1] ?? '';
}

function luminance(hex: string): number {
	const channels = [1, 3, 5].map((at) => {
		const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
		return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * (channels[0] ?? 0) + 0.7152 * (channels[1] ?? 0) + 0.0722 * (channels[2] ?? 0);
}

/** WCAG contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string): number {
	const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const TOKENS = [
	// name, dark, light
	['--site-bg', '#0c0e0d', '#fcfcfa'],
	['--site-panel', '#111413', '#f2f4ef'],
	['--site-card', '#101312', '#ffffff'],
	['--site-fg', '#e1e6e1', '#111512'],
	['--site-muted', '#8a948e', '#5d665f'],
	['--site-line', '#232a27', '#e0e4dc'],
	['--site-accent', '#a6e36e', '#2a7a14'],
] as const;

const FD_MAPPING = [
	['--color-fd-background', '--site-bg'],
	['--color-fd-foreground', '--site-fg'],
	['--color-fd-muted', '--site-panel'],
	['--color-fd-muted-foreground', '--site-muted'],
	['--color-fd-card', '--site-card'],
	['--color-fd-card-foreground', '--site-fg'],
	['--color-fd-popover', '--site-panel'],
	['--color-fd-popover-foreground', '--site-fg'],
	['--color-fd-border', '--site-line'],
	['--color-fd-primary', '--site-accent'],
	['--color-fd-primary-foreground', '--site-bg'],
	['--color-fd-secondary', '--site-panel'],
	['--color-fd-secondary-foreground', '--site-fg'],
	['--color-fd-accent', '--site-accent'],
	['--color-fd-accent-foreground', '--site-fg'],
	['--color-fd-ring', '--site-accent'],
] as const;

describe('theme', () => {
	it.each(TOKENS)('%s has its dark and light value', (name, dark, light) => {
		expect(block(css, '.dark')).toContain(`${name}: ${dark}`);
		expect(block(css, ':root')).toContain(`${name}: ${light}`);
	});

	it('keeps the fill and the terminal colours the same in both themes', () => {
		const root = block(css, ':root');
		for (const pair of [
			'--site-fill: #a6e36e',
			'--site-fill-ink: #0c0e0d',
			'--site-term: #080a09',
			'--site-term-fg: #cfd6cf',
			'--site-term-dim: #748078',
		]) {
			expect(root).toContain(pair);
		}
		expect(block(css, '.dark')).not.toMatch(/--site-(fill|term)/);
	});

	it('hangs a wrapped command line under the command, not under the sign', () => {
		const rule = block(css, ".site-term [data-kind='command']");
		expect(rule).toContain('display: block');
		expect(rule).toContain('padding-left: 2ch');
		expect(rule).toContain('text-indent: -2ch');
	});

	it('sets the docs menus and headings in the mono font', () => {
		expect(css).toMatch(
			/#nd-sidebar,\s*#nd-sidebar-mobile,\s*#nd-subnav,\s*#nd-toc,\s*#nd-page :is\(h1, h2, h3, h4\)\s*\{\s*font-family: var\(--font-mono\);\s*\}/,
		);
	});

	it('stops the cursor for reduced motion', () => {
		expect(css).toMatch(
			/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.site-cursor\s*\{[^}]*animation:\s*none/,
		);
	});

	it.each(FD_MAPPING)('%s follows %s', (name, token) => {
		expect(block(css, ':root')).toMatch(new RegExp(`${name}: [^;]*var\\(${token}\\)`));
	});

	it('gives headings, code and the navigation the mono font and the body the sans font', () => {
		const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
		const selector = /([^{}]*)\{[^}]*font-family:\s*var\(--font-mono\)/.exec(bare)?.[1] ?? '';
		for (const name of ['h1', 'h2', 'h3', 'h4', 'code', 'pre', '#nd-nav']) {
			expect(selector.split(',').map((part) => part.trim())).toContain(name);
		}
		expect(block(css, 'body')).toMatch(/font:[^;]*var\(--font-sans\)/);
	});

	it('draws a visible focus ring', () => {
		const ring = block(css, ':focus-visible');
		expect(ring).toMatch(/outline:\s*2px solid var\(--site-accent\)/);
		expect(ring).not.toMatch(/outline:\s*none/);
	});

	it('rings a focused header link in the accent at once, not fading in from the text colour', () => {
		// The links carry a colour transition that includes the outline colour, which starts at the text colour.
		const ring = block(css, '#nd-nav a:focus-visible');
		expect(ring).toMatch(/outline-color:\s*var\(--site-accent\)/);
		expect(ring).toMatch(/transition:\s*none/);
	});

	it('lets the opened menu of a narrow screen wrap, so that its links and the theme toggle stay inside', () => {
		const row = block(css, '#nd-nav .fd-scroll-container > div');
		expect(row).toMatch(/flex-wrap:\s*wrap/);
	});

	it('sets the product switcher list in the mono face', () => {
		expect(block(css, "[data-base-ui-portal] > [data-side] > [role='dialog']")).toMatch(
			/font-family:\s*var\(--font-mono\)/,
		);
	});

	it('frames a docs image, so that a white screenshot keeps its edge on the light page', () => {
		expect(block(css, '#nd-page .prose img')).toMatch(/border:\s*1px solid var\(--site-line\)/);
	});

	it('keeps the cookie banner above the header and the side menu (40) and below the search dialog and the popovers (50)', () => {
		expect(block(css, '.site-consent')).toMatch(/z-index:\s*45;/);
	});

	it('opens dark first, with and without JavaScript', () => {
		expect(layout).toMatch(/defaultTheme:\s*'dark'/);
		expect(layout).toMatch(/enableSystem:\s*false/);
		expect(layout).toMatch(/<html[^>]*className="dark"/);
	});

	it('loads no font from another host', () => {
		expect(css + layout).not.toMatch(/fonts\.(googleapis|gstatic)\.com|next\/font\/google/);
	});

	it.each([
		// dark
		['#e1e6e1', '#0c0e0d'],
		['#8a948e', '#0c0e0d'],
		['#a6e36e', '#0c0e0d'],
		['#8a948e', '#101312'],
		// light
		['#111512', '#fcfcfa'],
		['#5d665f', '#fcfcfa'],
		['#2a7a14', '#fcfcfa'],
		['#5d665f', '#ffffff'],
		// button and terminal
		['#0c0e0d', '#a6e36e'],
		['#cfd6cf', '#080a09'],
		['#748078', '#080a09'],
	])('%s on %s reads at AA', (text, background) => {
		expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
	});
});
