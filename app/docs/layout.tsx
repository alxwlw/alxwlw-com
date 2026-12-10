import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type { ReactNode } from 'react';

import { docsTree } from '@/lib/docs-collection';
import { baseOptions } from '@/lib/layout.shared';

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<DocsLayout tree={docsTree()} {...baseOptions()}>
			{children}
		</DocsLayout>
	);
}
