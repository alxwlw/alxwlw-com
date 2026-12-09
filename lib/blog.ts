import type { Metadata } from 'next';

import { absoluteUrl, SITE } from './site';

export interface PostMeta {
	slug: string;
	title: string;
	description: string;
	date: Date;
	draft: boolean;
	/** `/blog/<slug>` */
	url: string;
}

/** The frontmatter of a post as the collection hands it over, with the path of its file. */
export interface PostEntry {
	path: string;
	title: string;
	description: string;
	date: Date;
	draft: boolean;
}

export function postFromEntry(entry: PostEntry): PostMeta {
	const slug = entry.path.replace(/\.mdx$/, '');
	return {
		slug,
		title: entry.title,
		description: entry.description,
		date: entry.date,
		draft: entry.draft,
		url: `/blog/${slug}`,
	};
}

/** Without drafts, the newest first. */
export function publishedPosts(all: readonly PostMeta[]): PostMeta[] {
	return all.filter((post) => !post.draft).sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function latestPosts(all: readonly PostMeta[], count: number): PostMeta[] {
	return publishedPosts(all).slice(0, count);
}

/** `YYYY-MM-DD`, by UTC. */
export function formatPostDate(date: Date): string {
	return date.toISOString().slice(0, 10);
}

export function postMetadata(post: PostMeta): Metadata {
	return {
		title: post.title,
		description: post.description,
		// Next uses a page's openGraph in place of the root's, so the site name is repeated here.
		openGraph: {
			siteName: SITE.name,
			type: 'article',
			url: absoluteUrl(post.url),
			publishedTime: post.date.toISOString(),
		},
	};
}

/** What `/blog/<segments>` shows: the list, one post, or nothing (a 404). */
export type BlogTarget = { kind: 'index' } | { kind: 'post'; post: PostMeta };

export function blogTarget(
	all: readonly PostMeta[],
	segments: readonly string[] | undefined,
): BlogTarget | undefined {
	if (!segments || segments.length === 0) return { kind: 'index' };
	const [slug, ...rest] = segments;
	const post = rest.length === 0 ? publishedPosts(all).find((p) => p.slug === slug) : undefined;
	return post ? { kind: 'post', post } : undefined;
}

/**
 * The params of the one route `/blog/[[...slug]]` that serves the list and the posts: `[]` is the list, so the
 * list is never empty. Next refuses an empty `generateStaticParams()` under `output: 'export'` ("is missing
 * generateStaticParams()"), and a blog with no post must still build.
 */
export function blogParams(all: readonly PostMeta[]): { slug: string[] }[] {
	return [{ slug: [] }, ...publishedPosts(all).map((post) => ({ slug: [post.slug] }))];
}
