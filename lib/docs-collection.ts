import { docs } from 'collections/server';
import type * as PageTree from 'fumadocs-core/page-tree';
import { loader } from 'fumadocs-core/source';
import type { TOCItemType } from 'fumadocs-core/toc';
import type { MDXComponents } from 'mdx/types';
import { createElement, type ReactNode } from 'react';

import { docsPages } from './docs-map';
import { docsLabels, labelTree } from './docs-tree';
import { type Product, PRODUCTS } from './products';

/** The `/docs` section: the pages of `content/docs`. The only module that loads the built collection. */
export const docsSource = loader(docs.toFumadocsSource(), { baseUrl: '/docs' });

export interface DocsPageView {
	title: string;
	toc: TOCItemType[];
	product: Product;
	/** The source file of the page in the repository of the product. */
	file: string;
	/** The body of the page, rendered with these components. */
	body(components: MDXComponents): ReactNode;
}

/** The tree of the collection, the pages named as the maps name them. */
export function docsTree(): PageTree.Root {
	return labelTree(docsSource.getPageTree(), docsLabels(PRODUCTS));
}

/** The page at these segments; `undefined` for no such page, no product of it or no entry of it in the map. */
export function docsPage(slugs: readonly string[]): DocsPageView | undefined {
	const page = docsSource.getPage([...slugs]);
	const product = PRODUCTS.find((candidate) => candidate.slug === slugs[0]);
	if (!page || !product) return undefined;
	const entry = docsPages(product).find((candidate) => candidate.url === page.url);
	if (!entry) return undefined;
	const Body = page.data.body;
	return {
		title: page.data.title,
		toc: page.data.toc,
		product,
		file: entry.file,
		body: (components) => createElement(Body, { components }),
	};
}

export function docsParams(): { slug: string[] }[] {
	return docsSource.getPages().map((page) => ({ slug: page.slugs }));
}
