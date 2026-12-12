import { publishedSlugs } from './blog-files';
import { docsRoutes } from './docs-map';
import { PRODUCTS } from './products';
import { RSS_PATH } from './rss';

/** The static search index of the docs: a file of the export, not a page. */
export const SEARCH_INDEX_PATH = '/search.json';

/** Every page and file the export must contain, besides 404.html. A new static page is added here. */
export const STATIC_ROUTES: readonly string[] = [
	'/',
	'/about',
	'/privacy',
	'/projects',
	'/blog',
	'/docs',
	RSS_PATH,
	SEARCH_INDEX_PATH,
];

/** `blogDir` is relative to the working directory: the repository root for a build and for the check. */
export function expectedRoutes(blogDir = 'content/blog'): string[] {
	return [
		...STATIC_ROUTES,
		...PRODUCTS.map((product) => `/projects/${product.slug}`),
		...docsRoutes(PRODUCTS),
		...publishedSlugs(blogDir).map((slug) => `/blog/${slug}`),
	];
}
