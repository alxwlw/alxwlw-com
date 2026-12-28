import { ProductCard } from '@/components/product-card';
import { type Product, PRODUCTS } from '@/lib/products';

const COLUMNS = 6;

/**
 * The columns of each card: four for a screenshot, two for a terminal. A card that does not fit the rest of
 * its row takes that rest, so no row before the last one has a hole.
 */
function cardSpans(products: readonly Product[]): number[] {
	let used = 0;
	return products.map((product) => {
		const span = Math.min(product.visual.kind === 'screenshot' ? 4 : 2, COLUMNS - used);
		used = (used + span) % COLUMNS;
		return span;
	});
}

/** The six-column grid of the catalogue. */
export function ProductGrid() {
	const spans = cardSpans(PRODUCTS);
	return (
		<div className="site-grid">
			{PRODUCTS.map((product, index) => (
				<ProductCard key={product.slug} product={product} span={spans[index]} />
			))}
		</div>
	);
}
