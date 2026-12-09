import type { ReactNode } from 'react';

import { formatPostDate, type PostMeta } from '@/lib/blog';

/** The page of one post: its title, its day, then the body given as children. */
export function PostPage({ post, children }: { post: PostMeta; children?: ReactNode }) {
	return (
		<article className="site-page-head">
			<h1>{post.title}</h1>
			<p className="site-post-date">
				<time dateTime={formatPostDate(post.date)}>{formatPostDate(post.date)}</time>
			</p>
			<div className="site-post-body">{children}</div>
		</article>
	);
}
