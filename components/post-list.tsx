import { formatPostDate, type PostMeta } from '@/lib/blog';

/** The rows «day, title» of a list of posts. */
export function PostList({ posts }: { posts: readonly PostMeta[] }) {
	return (
		<ul className="site-posts">
			{posts.map((post) => (
				<li key={post.slug}>
					<time dateTime={formatPostDate(post.date)}>{formatPostDate(post.date)}</time>
					<a href={post.url}>{post.title}</a>
				</li>
			))}
		</ul>
	);
}
