import type { Metadata } from 'next';

import { ProductGrid } from '@/components/product-grid';
import { Prompt } from '@/components/prompt';

export const metadata: Metadata = { title: 'projects' };

export default function Page() {
	return (
		<section className="site-page-head">
			<Prompt command="ls projects/" />
			<h1>projects</h1>
			<ProductGrid />
		</section>
	);
}
