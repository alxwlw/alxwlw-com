import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PostMeta } from './blog';
import { PRODUCTS } from './products';
import { RSS_CONTENT_TYPE } from './rss';

// The route modules load the built collection through `@/lib/blog-source`, which a test cannot import.
const source = vi.hoisted(() => ({ posts: [] as unknown[] }));
vi.mock('@/lib/blog-source', async () => {
	const { createElement: h } = await import('react');
	return {
		allPosts: () => source.posts,
		postBody: (slug: string) => h('p', null, `body of ${slug}`),
	};
});

import BlogRoute from '@/app/(site)/blog/[[...slug]]/page';
import HomeRoute from '@/app/(site)/page';
import { GET as feed } from '@/app/rss.xml/route';

const post = (slug: string, day: string): PostMeta => ({
	slug,
	title: `Title of ${slug}`,
	description: `${slug} description`,
	date: new Date(`${day}T00:00:00Z`),
	draft: false,
	url: `/blog/${slug}`,
});

const params = (slug?: string[]) => ({ params: Promise.resolve({ slug }) });
const html = (element: unknown) =>
	renderToStaticMarkup(element as Parameters<typeof renderToStaticMarkup>[0]);

beforeEach(() => {
	source.posts = [];
});

describe('home route', () => {
	it('renders the home page: its heading, and a card for every product', () => {
		const page = html(HomeRoute());
		expect(page).toContain('<h1>alxwlw builds small open-source tools');
		expect(page).toContain('ls projects/');
		for (const product of PRODUCTS) expect(page).toContain(`href="/projects/${product.slug}"`);
	});

	it('shows the latest posts of the blog, and no section for an empty blog', () => {
		expect(html(HomeRoute())).not.toContain('/blog/first');
		source.posts = [post('first', '2026-12-02')];
		expect(html(HomeRoute())).toContain('<a href="/blog/first">');
	});
});

describe('blog route', () => {
	it('lists the posts at /blog, or says there are none', async () => {
		const empty = html(await BlogRoute(params()));
		expect(empty).toContain('<h1>blog</h1>');
		expect(empty).toContain('<p>No posts yet.</p>');
		source.posts = [post('first', '2026-12-02'), post('second', '2026-12-04')];
		const list = html(await BlogRoute(params()));
		expect(list).not.toContain('No posts yet.');
		expect(list).toContain('<a href="/blog/first">');
		expect(list).toContain('<a href="/blog/second">');
	});

	it('renders the post that one segment names, with its body', async () => {
		source.posts = [post('first', '2026-12-02'), post('second', '2026-12-04')];
		const page = html(await BlogRoute(params(['second'])));
		expect(page).toContain('<h1>Title of second</h1>');
		expect(page).toContain('<p>body of second</p>');
		expect(page).not.toContain('Title of first');
	});

	it('gives the not-found page for a segment no post has', async () => {
		source.posts = [post('first', '2026-12-02')];
		await expect(BlogRoute(params(['ghost']))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
	});
});

describe('feed route', () => {
	it('answers with the feed: its content type, the XML declaration, an rss element', async () => {
		const response = feed();
		expect(response.headers.get('content-type')).toBe(RSS_CONTENT_TYPE);
		const body = await response.text();
		expect(body.startsWith('<?xml')).toBe(true);
		expect(body).toContain('<rss');
		expect(body).not.toContain('<item>');
	});

	it('holds an item for a post', async () => {
		source.posts = [post('first', '2026-12-02')];
		expect(await feed().text()).toContain('<item>');
	});
});
