import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { BlogIndex } from '@/components/blog-index';
import { Home } from '@/components/home';
import { LatestPosts } from '@/components/latest-posts';
import { PostPage } from '@/components/post-page';

import type { PostMeta } from './blog';

const post = (slug: string, day: string, draft = false): PostMeta => ({
	slug,
	title: `Title of ${slug}`,
	description: `${slug} description`,
	date: new Date(`${day}T00:00:00Z`),
	draft,
	url: `/blog/${slug}`,
});
const posts = [
	post('old', '2026-11-04'),
	post('hidden', '2026-12-05', true),
	post('new', '2026-12-02'),
];

describe('BlogIndex', () => {
	it('says there are no posts, and shows no list, for an empty blog', () => {
		const html = renderToStaticMarkup(createElement(BlogIndex, { posts: [] }));
		expect(html).toContain('<p>No posts yet.</p>');
		expect(html).not.toContain('<ul');
		expect(html).not.toContain('<li');
	});

	it('lists a single post instead of the empty line', () => {
		const html = renderToStaticMarkup(
			createElement(BlogIndex, { posts: [post('new', '2026-12-02')] }),
		);
		expect(html).toContain('<a href="/blog/new">');
		expect(html).not.toContain('No posts yet.');
	});

	it('also says it when every post is a draft', () => {
		const html = renderToStaticMarkup(
			createElement(BlogIndex, { posts: [post('hidden', '2026-12-05', true)] }),
		);
		expect(html).toContain('No posts yet.');
		expect(html).not.toContain('/blog/hidden');
	});

	it('opens with the prompt and the heading', () => {
		const html = renderToStaticMarkup(createElement(BlogIndex, { posts: [] }));
		expect(html).toMatch(/<\/span> ls blog\/<\/p>/);
		expect(html).toContain('<h1>blog</h1>');
	});

	it('lists a published post as its day and a link to it, newest first, and leaves drafts out', () => {
		const html = renderToStaticMarkup(createElement(BlogIndex, { posts }));
		expect(html).not.toContain('No posts yet.');
		expect(html).toContain('<time dateTime="2026-12-02">2026-12-02</time>');
		expect(html).toContain('<a href="/blog/new">Title of new</a>');
		expect(html).toContain('<a href="/blog/old">Title of old</a>');
		expect(html).not.toContain('Title of hidden');
		expect(html.match(/<li/g)).toHaveLength(2);
		expect(html.indexOf('/blog/new')).toBeLessThan(html.indexOf('/blog/old'));
	});
});

describe('LatestPosts', () => {
	it('is not in the markup while there are no posts', () => {
		expect(renderToStaticMarkup(createElement(LatestPosts, { posts: [] }))).toBe('');
		expect(
			renderToStaticMarkup(
				createElement(LatestPosts, { posts: [post('hidden', '2026-12-05', true)] }),
			),
		).toBe('');
	});

	it('is a section with the prompt and a row for each of the latest three published posts', () => {
		const many = [
			post('p1', '2026-01-01'),
			post('p2', '2026-02-01'),
			post('p3', '2026-03-01'),
			post('p4', '2026-04-01'),
			post('hidden', '2026-12-05', true),
		];
		const html = renderToStaticMarkup(createElement(LatestPosts, { posts: many }));
		expect(html).toContain('<section data-section="latest-posts">');
		expect(html).toMatch(/<\/span> tail -3 blog\/<\/p>/);
		expect(html.match(/<li/g)).toHaveLength(3);
		expect(html).toContain('<a href="/blog/p4">Title of p4</a>');
		expect(html).toContain('<a href="/blog/p2">Title of p2</a>');
		expect(html).not.toContain('/blog/p1');
		expect(html).not.toContain('Title of hidden');
		expect(html).toContain('<time dateTime="2026-04-01">2026-04-01</time>');
	});
});

describe('PostPage', () => {
	it('shows the title, the day and the body', () => {
		const html = renderToStaticMarkup(
			createElement(
				PostPage,
				{ post: post('new', '2026-12-02') },
				createElement('p', null, 'the body'),
			),
		);
		expect(html).toContain('<h1>Title of new</h1>');
		expect(html).toContain('<time dateTime="2026-12-02">2026-12-02</time>');
		expect(html).toContain('<p>the body</p>');
	});
});

describe('Home', () => {
	it('has no latest-posts section while the blog is empty', () => {
		const html = renderToStaticMarkup(createElement(Home, { posts: [] }));
		expect(html).not.toContain('latest-posts');
		expect(html).not.toContain('tail -3');
	});

	it('puts the latest posts after the product grid', () => {
		const html = renderToStaticMarkup(createElement(Home, { posts }));
		expect(html.match(/data-section="latest-posts"/g)).toHaveLength(1);
		expect(html.indexOf('site-grid')).toBeLessThan(html.indexOf('data-section="latest-posts"'));
		expect(html).toContain('<a href="/blog/new">Title of new</a>');
		expect(html).not.toContain('Title of hidden');
	});
});
