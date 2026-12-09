// A plain anchor: the feed is a file, and a Next link asks for a page payload of it (a failed request
// before the browser falls back to the file).
import { RSS_PATH } from '@/lib/rss';
import { SITE } from '@/lib/site';

export function Footer() {
	return (
		<footer className="site-foot">
			<a href={RSS_PATH}>rss</a>
			<a href={SITE.github}>github</a>
			{SITE.bluesky ? <a href={SITE.bluesky}>bluesky</a> : null}
			<span>© alxwlw</span>
		</footer>
	);
}
