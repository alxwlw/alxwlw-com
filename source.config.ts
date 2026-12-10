import { applyMdxPreset, defineCollections, defineConfig, defineDocs } from 'fumadocs-mdx/config';
import { z } from 'zod';

export const blog = defineCollections({
	type: 'doc',
	dir: 'content/blog',
	// A post is a flat file `<slug>.mdx`; `publishedSlugs` takes exactly these files.
	files: ['*.mdx'],
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		draft: z.boolean().default(false),
	}),
});

// The docs of the products: `.md` pages and `meta.json` files, written by the fetch step before a build.
// The default preset stays; only its image plugin changes: an image is a path under `public/` whose size is
// read from the file, never an import, so that no file of a product is ever evaluated as a module.
export const docs = defineDocs({
	dir: 'content/docs',
	docs: { mdxOptions: applyMdxPreset({ remarkImageOptions: { useImport: false } }) },
});

export default defineConfig();
