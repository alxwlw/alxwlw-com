import { describe, expect, it } from 'vitest';

import {
	blogParams,
	blogTarget,
	formatPostDate,
	latestPosts,
	postFromEntry,
	type PostMeta,
	postMetadata,
	publishedPosts,
} from './blog';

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

describe('publishedPosts', () => {
	it('drops drafts and puts the newest first', () => {
		expect(publishedPosts(all).map((p) => p.slug)).toEqual(['new', 'old']);
	});

	it('does not reorder the list it is given', () => {
		const given = [...all];
		publishedPosts(given);
		expect(given.map((p) => p.slug)).toEqual(['old', 'hidden', 'new']);
	});
});

describe('latestPosts', () => {
	it('gives the latest N published posts', () => {
		expect(latestPosts(all, 1).map((p) => p.slug)).toEqual(['new']);
		expect(latestPosts(all, 5).map((p) => p.slug)).toEqual(['new', 'old']);
	});

	it('has nothing to show for an empty blog', () => {
		expect(publishedPosts([])).toEqual([]);
		expect(latestPosts([], 3)).toEqual([]);
	});
});

describe('formatPostDate', () => {
	it('prints a date as a UTC day', () => {
		expect(formatPostDate(new Date('2026-12-02T23:30:00Z'))).toBe('2026-12-02');
	});
});

describe('postFromEntry', () => {
	it('takes the slug from the file name and builds the url from it', () => {
		const date = new Date('2026-12-02T00:00:00Z');
		expect(
			postFromEntry({ path: 'first-post.mdx', title: 'T', description: 'D', date, draft: false }),
		).toEqual({
			slug: 'first-post',
			title: 'T',
			description: 'D',
			date,
			draft: false,
			url: '/blog/first-post',
		});
	});

	it('keeps the draft flag', () => {
		const date = new Date('2026-12-02T00:00:00Z');
		expect(
			postFromEntry({ path: 'a.mdx', title: 'T', description: 'D', date, draft: true }).draft,
		).toBe(true);
	});
});

describe('postMetadata', () => {
	it('repeats the site name of the root, which a page that sets its own openGraph replaces', () => {
		expect(postMetadata(post('new', '2026-12-02')).openGraph).toMatchObject({ siteName: 'alxwlw' });
	});

	it('gives the page a title, a description and an article card with an absolute url', () => {
		expect(postMetadata(post('new', '2026-12-02'))).toEqual({
			title: 'new',
			description: 'new description',
			openGraph: {
				siteName: 'alxwlw',
				type: 'article',
				url: 'https://alxwlw.com/blog/new',
				publishedTime: '2026-12-02T00:00:00.000Z',
			},
		});
	});
});

describe('blogParams', () => {
	it('is the list alone for an empty blog, never an empty set of params', () => {
		expect(blogParams([])).toEqual([{ slug: [] }]);
		expect(blogParams([post('hidden', '2026-12-05', true)])).toEqual([{ slug: [] }]);
	});

	it('adds a page for each published post and none for a draft', () => {
		expect(blogParams(all)).toEqual([{ slug: [] }, { slug: ['new'] }, { slug: ['old'] }]);
	});
});

describe('blogTarget', () => {
	it('is the list for no segments', () => {
		expect(blogTarget(all, [])).toEqual({ kind: 'index' });
		expect(blogTarget(all, undefined)).toEqual({ kind: 'index' });
	});

	it('is the post for the slug of a published post', () => {
		expect(blogTarget(all, ['new'])).toEqual({ kind: 'post', post: post('new', '2026-12-02') });
	});

	it('is nothing for a draft, an unknown slug or a deeper path', () => {
		expect(blogTarget(all, ['hidden'])).toBeUndefined();
		expect(blogTarget(all, ['nope'])).toBeUndefined();
		expect(blogTarget(all, ['new', 'more'])).toBeUndefined();
		expect(blogTarget([], ['new'])).toBeUndefined();
	});
});
