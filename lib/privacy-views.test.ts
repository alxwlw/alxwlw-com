import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import PrivacyPage, { metadata } from '@/app/(site)/privacy/page';
import { Privacy } from '@/components/privacy';

// The copy is typed here, not read from the component: a change of the text has to touch the test too.
const PARAGRAPHS = [
	'This site counts page views and nothing else. There are no accounts, no forms and no ads.',
	'Two events, a page view and a page leave, go to PostHog, hosted in the EU. Each carries the address of the page, the referrer, the campaign tags of the link you followed and what a browser tells any site: its type and version, the operating system, the screen size, the language and the time zone. A page leave, or the view of the next page, also says how long the page you left was open and how far it was scrolled. PostHog also receives your IP address and does not keep it. The requests go through this domain (alxwlw.com/ingest), and the cookies of this site are not passed on.',
	'Nothing is written to cookies or to the storage of your browser. PostHog tells the visits of one day apart by a hash it computes on its servers from your IP address, the user agent, the name of this site and a salt that changes daily; the next day the hash is different.',
	'The same as before you answered. Only the answer itself is kept, in the local storage of your browser, so the banner does not ask again.',
	'PostHog keeps a random identifier in a cookie and in the local and session storage of your browser, so visits on different days count as one visitor. It also keeps the approximate place your IP address points to: the country, the region, the city, the postal code and the coordinates of that place.',
	'The colour theme, once you switch it. It stays in local storage and is sent nowhere.',
	'Clear the data of this site in your browser, and the banner asks again.',
];

describe('Privacy', () => {
	const html = renderToStaticMarkup(createElement(Privacy, {}));

	it('opens with the prompt and the heading', () => {
		expect(html).toContain('cat privacy.md');
		expect(html).toContain('<h1>privacy</h1>');
		expect(html.split('<h1').length - 1).toBe(1);
	});

	it('holds the six sections in order', () => {
		const headings = [...html.matchAll(/<h2>([^<]*)<\/h2>/g)].map((match) => match[1]);
		expect(headings).toEqual([
			'What is counted',
			'Before you answer the banner',
			'If you decline',
			'If you accept',
			'What else is stored',
			'Changing your answer',
		]);
	});

	it('holds the seven paragraphs as written', () => {
		for (const text of PARAGRAPHS) {
			expect(html).toContain(`<p>${text}</p>`);
		}
		expect(html.split('<p>').length - 1).toBe(7);
		// The paragraphs follow the headings in the order of the draft.
		const order = PARAGRAPHS.map((text) => html.indexOf(`<p>${text}</p>`));
		expect(order).toEqual([...order].sort((a, b) => a - b));
	});

	it('names the ingest address as text, not as a link', () => {
		expect(html).toContain('(alxwlw.com/ingest)');
		expect(html).not.toContain('<a');
	});

	it('is the page of /privacy', () => {
		expect(metadata.title).toBe('privacy');
		expect(renderToStaticMarkup(createElement(PrivacyPage))).toBe(html);
	});
});
