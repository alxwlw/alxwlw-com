import { editUrl } from '@/lib/docs-map';
import type { Product } from '@/lib/products';

/** The line under a page of the docs: the source file on GitHub and the branch the page was taken from. */
export function DocsEdit({
	product,
	file,
}: {
	product: Pick<Product, 'repo' | 'branch'>;
	file: string;
}) {
	return (
		<p className="docs-edit">
			<a href={editUrl(product, file)}>{`edit on github: ${product.repo}`}</a>
			<span>{`updated from ${product.branch}`}</span>
		</p>
	);
}
