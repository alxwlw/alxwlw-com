import type * as PageTree from 'fumadocs-core/page-tree';
import { describe, expect, it } from 'vitest';

import { docsLabels, labelTree } from './docs-tree';
import { PRODUCTS } from './products';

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
		expect(labels.get('/docs/stack')).toBe('Overview');
		expect(labels.get('/docs/plane-bridge/packages/plane-kit')).toBe('plane-kit');
		expect(labels.has('/docs/stack/release')).toBe(false);
	});
});
