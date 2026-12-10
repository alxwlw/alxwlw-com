import type { Metadata } from 'next';

import { DocsIndex } from '@/components/docs-index';
import { PRODUCTS } from '@/lib/products';

export const metadata: Metadata = { title: 'docs' };

export default function Page() {
	return <DocsIndex products={PRODUCTS} />;
}
