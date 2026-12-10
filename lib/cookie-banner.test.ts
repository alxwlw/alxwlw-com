import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { Analytics } from '@/components/analytics';
import { CookieBanner } from '@/components/cookie-banner';

describe('CookieBanner', () => {
	const html = renderToStaticMarkup(
		createElement(CookieBanner, { onAccept: vi.fn(), onDecline: vi.fn() }),
	);

	it('is a labelled section', () => {
		expect(html).toContain('<section class="site-consent" aria-label="Cookie consent">');
	});

	it('says what each answer does, as written', () => {
		expect(html).toContain(
			'This site counts page views with PostHog. Accept, and a cookie recognises you between visits. Decline, and visits are counted without cookies.',
		);
	});

	it('links the privacy page', () => {
		expect(html).toContain('<a href="/privacy">privacy</a>');
	});

	it('has the two buttons, decline first', () => {
		const buttons = [...html.matchAll(/<button type="button"[^>]*>([^<]*)<\/button>/g)].map(
			(match) => match[1],
		);
		expect(buttons).toEqual(['decline', 'accept']);
		expect(html).toContain('class="site-btn site-btn-small site-btn-ghost">decline</button>');
		expect(html).toContain('class="site-btn site-btn-small site-btn-primary">accept</button>');
	});

	it('renders nothing from the stateful wrapper on the server', () => {
		expect(renderToStaticMarkup(createElement(Analytics))).toBe('');
	});
});
