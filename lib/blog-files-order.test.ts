import { describe, expect, it, vi } from 'vitest';

// The order a directory lists its files in is up to the filesystem; the mock gives an unsorted one.
vi.mock('node:fs', () => ({
	readdirSync: () => [
		{ name: 'z.mdx', isFile: () => true },
		{ name: 'a.mdx', isFile: () => true },
		{ name: 'm.mdx', isFile: () => true },
	],
	readFileSync: () => '---\ntitle: T\n---\n',
}));

const { publishedSlugs } = await import('./blog-files');

describe('publishedSlugs', () => {
	it('sorts the slugs whatever order the directory gives', () => {
		expect(publishedSlugs('anywhere')).toEqual(['a', 'm', 'z']);
	});
});
