import { loader } from 'fumadocs-core/source';
import { defineCollections } from 'fumadocs-mdx/macro';
import type { MDXComponents } from 'mdx/types';
import { createElement, type ReactNode } from 'react';

import { postFromEntry, type PostMeta } from './blog';
import { blogSchema } from './blog-schema';

const blog = defineCollections({
	type: 'doc',
	dir: 'content/blog',
	// A post is a flat file `<slug>.mdx`; `publishedSlugs` takes exactly these files.
	files: ['*.mdx'],
	async: false,
	schema: blogSchema,
});

/** The `/blog` section: the MDX files of `content/blog`. The only module that loads the built collection. */
const source = loader(blog.toFumadocsSource(), { baseUrl: '/blog' });

/** Every post of the collection, drafts included. */
export function allPosts(): PostMeta[] {
	return source.getPages().map((page) => postFromEntry({ ...page.data, path: page.path }));
}

/** The MDX body of the post with this slug, rendered with these components; `undefined` for no such post. */
export function postBody(slug: string, components: MDXComponents): ReactNode {
	const Body = source.getPage([slug])?.data.body;
	return Body ? createElement(Body, { components }) : undefined;
}
