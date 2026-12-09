import { PostList } from '@/components/post-list';
import { Prompt } from '@/components/prompt';
import { latestPosts, type PostMeta } from '@/lib/blog';

/** The three latest posts for the home page. There is no section at all while there are no posts. */
export function LatestPosts({ posts }: { posts: readonly PostMeta[] }) {
	const latest = latestPosts(posts, 3);
	if (latest.length === 0) return null;
	return (
		<section data-section="latest-posts">
			<Prompt command="tail -3 blog/" />
			<PostList posts={latest} />
		</section>
	);
}
