import Link from 'next/link';

import { ProductVisual } from '@/components/product-visual';
import { getStartedHref, type Product } from '@/lib/products';

/**
 * A catalogue card. The name is the link to the product page and stretches over the whole card;
 * `docs →` is a second link above it, so no link sits inside another.
 */
export function ProductCard({
	product,
	span = product.visual.kind === 'screenshot' ? 4 : 2,
}: {
	product: Product;
	/** Columns of the six-column grid; without it, those of the picture's kind. */
	span?: number;
}) {
	return (
		<article className={`site-card site-span-${span}`}>
			<ProductVisual product={product} placement="card" />
			<div className="site-card-body">
				<h3>
					<Link href={`/projects/${product.slug}`} className="site-card-link">
						{product.name}
					</Link>
				</h3>
				<p>{product.tagline}</p>
				<div className="site-tags">
					{product.tags.map((tag) => (
						<span key={tag} className="site-tag">
							{tag}
						</span>
					))}
					<Link href={getStartedHref(product)} className="site-more">
						docs →
					</Link>
				</div>
			</div>
		</article>
	);
}
