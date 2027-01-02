import type * as PageTree from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';

import { docsLabels, docsOrigin, labelTree } from './docs-tree';
import { type Product, PRODUCTS } from './products';

const TREE: PageTree.Root = {
	name: 'Docs',
	children: [
		{
			type: 'folder',
			name: 'acme',
			root: true,
			index: { type: 'page', name: 'Acme', url: '/docs/acme' },
			children: [
				{ type: 'page', name: 'Acme', url: '/docs/acme' },
				{ type: 'page', name: 'Guide', url: '/docs/acme/guide' },
				{ type: 'separator', name: 'Packages' },
				{ type: 'page', name: '@acme/kit', url: '/docs/acme/packages/kit' },
			],
		},
	],
};

describe('labelTree', () => {
	it('renames the pages the map labels, as children and as a folder index, and nothing else', () => {
		const labels = new Map([
			['/docs/acme', 'Overview'],
			['/docs/acme/packages/kit', 'kit'],
		]);
		const folder = labelTree(TREE, labels).children[0] as PageTree.Folder;
		expect(folder.name).toBe('acme');
		expect(folder.index?.name).toBe('Overview');
		expect(folder.children.map((node) => node.name)).toEqual([
			'Overview',
			'Guide',
			'Packages',
			'kit',
		]);
	});

	it('renames in the fallback tree too and leaves the given tree as it was', () => {
		const labelled = labelTree(
			{ ...TREE, fallback: TREE },
			new Map([['/docs/acme/guide', 'Start']]),
		);
		expect((labelled.fallback!.children[0] as PageTree.Folder).children[1]!.name).toBe('Start');
		expect((TREE.children[0] as PageTree.Folder).children[1]!.name).toBe('Guide');
	});
});

describe('docsLabels', () => {
	it('collects the labels of the maps by address', () => {
		const labels = docsLabels(PRODUCTS);
		expect(labels.get('/docs/keepcanon')).toBe('Overview');
		expect(labels.get('/docs/plane-bridge/packages/plane-kit')).toBe('plane-kit');
		expect(labels.has('/docs/keepcanon/release')).toBe(false);
	});
});

describe('docsOrigin', () => {
	const products: Pick<Product, 'slug' | 'docs'>[] = [
		{ slug: 'acme', docs: { pages: [{ file: 'README.md', slug: '' }] } },
		{
			slug: 'gadget',
			docs: {
				pages: [
					{ file: 'README.md', slug: '' },
					{ file: 'docs/setup.md', slug: 'setup' },
				],
				sections: [
					{ slug: 'packages', title: 'Packages', pages: [{ file: 'kit/NOTES.md', slug: 'kit' }] },
				],
			},
		},
	];

	it('gives the product that maps the address and the source file of the page', () => {
		expect(docsOrigin(products, '/docs/gadget/setup')).toEqual({
			product: products[1],
			file: 'docs/setup.md',
		});
		expect(docsOrigin(products, '/docs/gadget/packages/kit')?.file).toBe('kit/NOTES.md');
		expect(docsOrigin(products, '/docs/acme')?.product).toBe(products[0]);
	});

	it('gives nothing for a page its product does not map and for an address of no product', () => {
		expect(docsOrigin(products, '/docs/acme/setup')).toBeUndefined();
		expect(docsOrigin(products, '/docs/other')).toBeUndefined();
	});
});
