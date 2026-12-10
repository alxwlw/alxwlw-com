import { ButtonLink } from '@/components/button-link';
import { LatestPosts } from '@/components/latest-posts';
import { ProductGrid } from '@/components/product-grid';
import { Prompt } from '@/components/prompt';
import type { PostMeta } from '@/lib/blog';

export function Home({ posts }: { posts: readonly PostMeta[] }) {
	return (
		<>
			<section className="site-hero">
				<Prompt command="whoami" />
				<h1>
					alxwlw builds small open-source tools for people who run their own infrastructure.
					<span className="site-cursor" aria-hidden="true" />
				</h1>
				<p className="site-sub">MIT-licensed, self-hosted projects, each documented here.</p>
				<div className="site-cta">
					<ButtonLink href="/projects" variant="primary">
						browse projects
					</ButtonLink>
					<ButtonLink href="/docs" variant="ghost">
						read the docs
					</ButtonLink>
				</div>
			</section>
			<section>
				<Prompt command="ls projects/" />
				<ProductGrid />
			</section>
			<LatestPosts posts={posts} />
		</>
	);
}
