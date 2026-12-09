import { PostList } from '@/components/post-list';
import { Prompt } from '@/components/prompt';
import { type PostMeta, publishedPosts } from '@/lib/blog';

/** The page of the blog: every published post, or the honest line that there are none. */
export function BlogIndex({ posts }: { posts: readonly PostMeta[] }) {
	const published = publishedPosts(posts);
	return (
		<section className="site-page-head">
			<Prompt command="ls blog/" />
			<h1>blog</h1>
			{published.length > 0 ? <PostList posts={published} /> : <p>No posts yet.</p>}
		</section>
	);
}
