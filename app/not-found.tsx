import type { Metadata } from 'next';

import { NotFoundPage } from '@/components/not-found-page';
import { SiteShell } from '@/components/site-shell';

export const metadata: Metadata = { title: 'Not found' };

export default function NotFound() {
	return (
		<SiteShell>
			<NotFoundPage />
		</SiteShell>
	);
}
