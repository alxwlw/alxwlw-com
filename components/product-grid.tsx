import { ProductCard } from '@/components/product-card';
import { PRODUCTS } from '@/lib/products';

/** The six-column grid of the catalogue: a screenshot card takes four columns, a terminal card two. */
export function ProductGrid() {
	return (
		<div className="site-grid">
			{PRODUCTS.map((product) => (
				<ProductCard key={product.slug} product={product} />
			))}
		</div>
	);
}
