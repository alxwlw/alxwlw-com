import { describe, expect, it } from 'vitest';

import { absoluteUrl, SITE } from './site';

describe('site', () => {
	it('names the site and its origin', () => {
		expect(SITE.name).toBe('alxwlw');
		expect(SITE.url).toBe('https://alxwlw.com');
		expect(SITE.github).toBe('https://github.com/alxwlw');
		expect(SITE.bluesky).toBe('https://bsky.app/profile/alxwlw.bsky.social');
	});
	it('joins a path to the origin', () => {
		expect(absoluteUrl('/')).toBe('https://alxwlw.com/');
		expect(absoluteUrl('/blog/x')).toBe('https://alxwlw.com/blog/x');
	});
	it('refuses a path without a leading slash', () => {
		expect(() => absoluteUrl('blog')).toThrow();
	});
});
