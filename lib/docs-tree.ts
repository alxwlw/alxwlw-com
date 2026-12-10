import type * as PageTree from 'fumadocs-core/page-tree';

import { docsPages } from './docs-map';
import type { Product } from './products';

/** Page address → label of the map; a page without a label is not in the result. */
export function docsLabels(
	products: readonly Pick<Product, 'slug' | 'docs'>[],
): Map<string, string> {
	const labels = new Map<string, string>();
	for (const product of products) {
		for (const page of docsPages(product)) {
			if (page.label !== undefined) labels.set(page.url, page.label);
		}
	}
	return labels;
}

function labelNode<Node extends PageTree.Node>(
	node: Node,
	labels: ReadonlyMap<string, string>,
): Node {
	if (node.type === 'page') return { ...node, name: labels.get(node.url) ?? node.name };
	if (node.type === 'separator') return node;
	return {
		...node,
		...(node.index ? { index: labelNode(node.index, labels) } : {}),
		children: node.children.map((child) => labelNode(child, labels)),
	};
}

/** A new tree in which a page node with an address of `labels` has that name; the given tree is not changed. */
export function labelTree(tree: PageTree.Root, labels: ReadonlyMap<string, string>): PageTree.Root {
	return {
		...tree,
		children: tree.children.map((child) => labelNode(child, labels)),
		...(tree.fallback ? { fallback: labelTree(tree.fallback, labels) } : {}),
	};
}

/** The product whose docs map has a page at this address, and the source file of that page; `undefined` when no map has it. */
export function docsOrigin<P extends Pick<Product, 'slug' | 'docs'>>(
	products: readonly P[],
	url: string,
): { product: P; file: string } | undefined {
	for (const product of products) {
		const page = docsPages(product).find((candidate) => candidate.url === url);
		if (page) return { product, file: page.file };
	}
	return undefined;
}
