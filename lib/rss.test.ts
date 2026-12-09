import { describe, expect, it } from 'vitest';

import type { PostMeta } from './blog';
import { buildRss, RSS_CONTENT_TYPE, rssResponse } from './rss';

const post = (slug: string, day: string, draft = false): PostMeta => ({
	slug,
	title: slug,
	description: `${slug} description`,
	date: new Date(`${day}T00:00:00Z`),
	draft,
	url: `/blog/${slug}`,
});
const all = [
	post('old', '2026-11-04'),
	post('hidden', '2026-12-05', true),
	post('new', '2026-12-02'),
];
const site = { name: 'alxwlw', url: 'https://alxwlw.com', description: 'd' };

describe('buildRss', () => {
	it('is a valid feed without items for an empty blog', () => {
		const xml = buildRss(site, []);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(xml).toContain('<rss version="2.0"');
		expect(xml).toContain('<title>alxwlw</title>');
		expect(xml).toContain('<link>https://alxwlw.com/</link>');
		expect(xml).toContain('<description>d</description>');
		expect(xml).toContain('</channel>');
		expect(xml).not.toContain('<item>');
	});

	it('gives a post an absolute link, a permalink guid and an RFC 822 date', () => {
		const xml = buildRss(site, [post('new', '2026-12-02')]);
		expect(xml).toContain('<link>https://alxwlw.com/blog/new</link>');
		expect(xml).toContain('<guid isPermaLink="true">https://alxwlw.com/blog/new</guid>');
		expect(xml).toContain('<pubDate>Wed, 02 Dec 2026 00:00:00 GMT</pubDate>');
		expect(xml).toContain('<description>new description</description>');
		expect(xml.match(/<item>/g)).toHaveLength(1);
	});

	it('escapes markup in a title and a description', () => {
		const xml = buildRss(site, [
			{ ...post('x', '2026-12-02'), title: 'A & B <c>', description: 'say "hi" & \'bye\'' },
		]);
		expect(xml).toContain('<title>A &amp; B &lt;c&gt;</title>');
		expect(xml).toContain('<description>say &quot;hi&quot; &amp; &apos;bye&apos;</description>');
	});

	it('leaves drafts out and lists the newest post first', () => {
		const xml = buildRss(site, all);
		expect(xml).not.toContain('/blog/hidden');
		expect(xml.match(/<item>/g)).toHaveLength(2);
		expect(xml.indexOf('/blog/new')).toBeLessThan(xml.indexOf('/blog/old'));
	});
});

describe('the shape of the feed', () => {
	it('closes every element it opens and ends with a line end', () => {
		const xml = buildRss(site, [post('new', '2026-12-02'), post('old', '2026-11-04')]);
		for (const tag of ['rss', 'channel', 'item']) {
			expect(xml.match(new RegExp(`<${tag}[ >]`, 'g'))).toHaveLength(tag === 'item' ? 2 : 1);
			expect(xml.match(new RegExp(`</${tag}>`, 'g'))).toHaveLength(tag === 'item' ? 2 : 1);
		}
		expect(xml.indexOf('<channel>')).toBeLessThan(xml.indexOf('<item>'));
		expect(xml.lastIndexOf('</item>')).toBeLessThan(xml.indexOf('</channel>'));
		expect(xml.endsWith('</rss>\n')).toBe(true);
	});
});

describe('rssResponse', () => {
	it('serves the feed as application/rss+xml in UTF-8', async () => {
		const response = rssResponse(site, [post('new', '2026-12-02')]);
		expect(RSS_CONTENT_TYPE).toBe('application/rss+xml; charset=utf-8');
		expect(response.headers.get('content-type')).toBe('application/rss+xml; charset=utf-8');
		expect(await response.text()).toBe(buildRss(site, [post('new', '2026-12-02')]));
	});
});
