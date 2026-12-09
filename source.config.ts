import { defineCollections, defineConfig, defineDocs } from 'fumadocs-mdx/config';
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
export const docs = defineDocs({ dir: 'content/docs' });

export default defineConfig();
