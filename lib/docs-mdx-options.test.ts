import { remarkImage } from 'fumadocs-core/mdx-plugins';
import { expect, it } from 'vitest';

import { docsMdxOptions } from './docs-mdx-options';

/** The options the docs collection compiles with, as a build asks for them. */
async function docsOptions() {
	return docsMdxOptions();
}

it('compiles the images of the docs as paths under public/, never as imports', async () => {
	const { remarkPlugins } = await docsOptions();
	const image = (remarkPlugins ?? []).filter(
		(plugin) => Array.isArray(plugin) && plugin[0] === remarkImage,
	);
	expect(image).toHaveLength(1);
	const [, options] = image[0] as [unknown, { useImport?: boolean }];
	expect(options.useImport).toBe(false);
});
