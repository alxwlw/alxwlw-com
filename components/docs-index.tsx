import Link from 'next/link';

import { Prompt } from '@/components/prompt';
import { docsRoot } from '@/lib/docs-map';
import type { Product } from '@/lib/products';

/** The entry page of the docs: a prompt line and one line per product. */
export function DocsIndex({ products }: { products: readonly Product[] }) {
	return (
		<div className="site-page-head">
			<Prompt command="ls docs/" />
			<h1>docs</h1>
			<ul className="docs-index">
				{products.map((product) => (
					<li key={product.slug}>
						<Link href={docsRoot(product)}>{product.name}</Link>
						<span>{product.tagline}</span>
					</li>
				))}
			</ul>
		</div>
	);
}
