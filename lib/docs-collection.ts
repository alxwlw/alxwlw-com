import type * as PageTree from 'fumadocs-core/page-tree';
import { loader } from 'fumadocs-core/source';
import type { TOCItemType } from 'fumadocs-core/toc';
import { defineDocs } from 'fumadocs-mdx/macro';
import type { MDXComponents } from 'mdx/types';
import { createElement, type ReactNode } from 'react';

import { docsMdxOptions } from './docs-mdx-options';
import { docsLabels, docsOrigin, labelTree } from './docs-tree';
import { type Product, PRODUCTS } from './products';

// The docs of the products: `.md` pages and `meta.json` files, written by the fetch step before a build. Every page
// loads upfront: a static export renders them all.
const docs = defineDocs({
	dir: 'content/docs',
	docs: { async: false, mdxOptions: docsMdxOptions },
});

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

/** The page at these segments; `undefined` for no such page or no entry of it in a map. */
export function docsPage(slugs: readonly string[]): DocsPageView | undefined {
	const page = docsSource.getPage([...slugs]);
	const origin = page && docsOrigin(PRODUCTS, page.url);
	if (!page || !origin) return undefined;
	const Body = page.data.body;
	return {
		title: page.data.title,
		toc: page.data.toc,
		...origin,
		body: (components) => createElement(Body, { components }),
	};
}

export function docsParams(): { slug: string[] }[] {
	return docsSource.getPages().map((page) => ({ slug: page.slugs }));
}
