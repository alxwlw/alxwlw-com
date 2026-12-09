import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BlogIndex } from '@/components/blog-index';
import { PostPage } from '@/components/post-page';
import { blogParams, blogTarget, postMetadata } from '@/lib/blog';
import { allPosts, postBody } from '@/lib/blog-source';

// The list and the posts are one route: `/blog` is the empty segment list, so `generateStaticParams()` is
// never empty (see `blogParams`).
export const dynamicParams = false;

type Params = Promise<{ slug?: string[] }>;

export function generateStaticParams() {
	return blogParams(allPosts());
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
	const target = blogTarget(allPosts(), (await params).slug);
	if (!target) notFound();
	return target.kind === 'index' ? { title: 'blog' } : postMetadata(target.post);
}

export default async function Page({ params }: { params: Params }) {
	const posts = allPosts();
	const target = blogTarget(posts, (await params).slug);
	if (!target) notFound();
	if (target.kind === 'index') return <BlogIndex posts={posts} />;
	const body = postBody(target.post.slug, defaultMdxComponents);
	if (!body) notFound();
	return <PostPage post={target.post}>{body}</PostPage>;
}
