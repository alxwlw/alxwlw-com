import { HomeLayout } from 'fumadocs-ui/layouts/home';
import type { ReactNode } from 'react';

import { Footer } from '@/components/footer';
import { baseOptions } from '@/lib/layout.shared';

/** The header and the footer around a page; the footer stays at the bottom of the window on a short page. */
export function SiteShell({ children }: { children: ReactNode }) {
	return (
		<HomeLayout {...baseOptions()}>
			<div className="site-wrap">
				<div className="site-content">{children}</div>
				<Footer />
			</div>
		</HomeLayout>
	);
}
