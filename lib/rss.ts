import { type PostMeta, publishedPosts } from './blog';
import { absoluteUrl } from './site';

export const RSS_PATH = '/rss.xml';
export const RSS_CONTENT_TYPE = 'application/rss+xml; charset=utf-8';

interface Feed {
	name: string;
	url: string;
	description: string;
}

function escapeXml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&apos;');
}

function item(post: PostMeta): string {
	const link = escapeXml(absoluteUrl(post.url));
	return [
		'<item>',
		`<title>${escapeXml(post.title)}</title>`,
		`<link>${link}</link>`,
		`<guid isPermaLink="true">${link}</guid>`,
		`<pubDate>${post.date.toUTCString()}</pubDate>`,
		`<description>${escapeXml(post.description)}</description>`,
		'</item>',
	].join('');
}

/** An RSS 2.0 feed of the published posts, the newest first. */
export function buildRss(site: Feed, posts: readonly PostMeta[]): string {
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<rss version="2.0">',
		'<channel>',
		`<title>${escapeXml(site.name)}</title>`,
		`<link>${escapeXml(site.url)}/</link>`,
		`<description>${escapeXml(site.description)}</description>`,
		...publishedPosts(posts).map(item),
		'</channel>',
		'</rss>',
		'',
	].join('\n');
}

export function rssResponse(site: Feed, posts: readonly PostMeta[]): Response {
	return new Response(buildRss(site, posts), { headers: { 'content-type': RSS_CONTENT_TYPE } });
}
