import { allPosts } from '@/lib/blog-source';
import { rssResponse } from '@/lib/rss';
import { SITE } from '@/lib/site';

export const dynamic = 'force-static';

export function GET() {
	return rssResponse(SITE, allPosts());
}
