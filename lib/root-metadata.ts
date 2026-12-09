import type { Metadata } from 'next';

import { RSS_PATH } from './rss';
import { SITE } from './site';

/** The metadata of every page: the title template, link previews and the feed for readers. No preview image yet. */
export const ROOT_METADATA: Metadata = {
	metadataBase: new URL(SITE.url),
	title: { default: 'alxwlw', template: '%s · alxwlw' },
	description: SITE.description,
	openGraph: { siteName: SITE.name, type: 'website' },
	twitter: { card: 'summary' },
	alternates: { types: { 'application/rss+xml': RSS_PATH } },
};
