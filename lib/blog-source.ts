import { blog } from 'collections/server';
import { loader } from 'fumadocs-core/source';
import { toFumadocsSource } from 'fumadocs-mdx/runtime/server';
import type { MDXComponents } from 'mdx/types';
import { createElement, type ReactNode } from 'react';

import { postFromEntry, type PostMeta } from './blog';

/** The `/blog` section: the MDX files of `content/blog`. The only module that loads the built collection. */
const source = loader(toFumadocsSource(blog, []), { baseUrl: '/blog' });

/** Every post of the collection, drafts included. */
export function allPosts(): PostMeta[] {
	return source.getPages().map((page) => postFromEntry({ ...page.data, path: page.path }));
}

/** The MDX body of the post with this slug, rendered with these components; `undefined` for no such post. */
export function postBody(slug: string, components: MDXComponents): ReactNode {
	const Body = source.getPage([slug])?.data.body;
	return Body ? createElement(Body, { components }) : undefined;
}
