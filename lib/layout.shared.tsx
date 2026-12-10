import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';

import { ButtonLink } from '@/components/button-link';
import { SITE } from '@/lib/site';

/**
 * The header of every page. A link is added together with the page it points to, because the export check
 * fails on a link to a page that is missing. The links are `secondary`: Fumadocs sets those on the right,
 * where the mock-up keeps the whole link set, and the plain ones next to the brand.
 */
export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: (
				<span className="site-brand">
					<span className="site-brand-path">~/</span>alxwlw
				</span>
			),
		},
		links: [
			{ text: 'projects', url: '/projects', secondary: true },
			{ text: 'docs', url: '/docs', secondary: true },
			{ text: 'blog', url: '/blog', secondary: true },
			{ text: 'about', url: '/about', secondary: true },
			{
				type: 'custom',
				secondary: true,
				children: (
					<ButtonLink href={SITE.github} variant="ghost" external small>
						github
					</ButtonLink>
				),
			},
		],
	};
}
