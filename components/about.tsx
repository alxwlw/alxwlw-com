import { Prompt } from '@/components/prompt';
import { RSS_PATH } from '@/lib/rss';
import { SITE } from '@/lib/site';

/** The about page. The feed is a file, so its link is a plain anchor, as in the footer. */
export function About() {
	return (
		<section className="site-page-head site-about">
			<Prompt command="cat about.md" />
			<h1>about</h1>
			<p>
				alxwlw writes small open-source tools for people who run their own infrastructure: a
				toolchain canon for a family of repositories, integrations for Plane, a sync service for
				Wealthfolio and a web console for coding agents.
			</p>
			<p>
				Everything here is MIT-licensed and self-hosted. Each project has a page on this site; the
				source and the issues live on GitHub.
			</p>
			<p>
				Forks kept in the open: <a href={`${SITE.github}/cannon`}>cannon</a> and{' '}
				<a href={`${SITE.github}/wealthfolio`}>wealthfolio</a>.
			</p>
			<div className="site-about-links">
				<a href={SITE.github}>github</a>
				<a href={RSS_PATH}>rss</a>
				{SITE.bluesky ? <a href={SITE.bluesky}>bluesky</a> : null}
			</div>
		</section>
	);
}
