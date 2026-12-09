import type { DocsPageEntry, Product } from './products';

export interface DocsPageRef {
	file: string;
	/** Segments after `/docs`: ['stack', 'packages', 'tsconfig']. */
	slugs: readonly string[];
	url: string;
	label?: string;
	/** Slug of the section the page belongs to. */
	section?: string;
}

type Mapped = Pick<Product, 'slug' | 'docs'>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function docsRoot(product: Pick<Product, 'slug'>): string {
	return `/docs/${product.slug}`;
}

function ref(product: Mapped, entry: DocsPageEntry, section?: string): DocsPageRef {
	const slugs = [product.slug, ...(section ? [section] : []), ...(entry.slug ? [entry.slug] : [])];
	return {
		file: entry.file,
		slugs,
		url: `/docs/${slugs.join('/')}`,
		...(entry.label === undefined ? {} : { label: entry.label }),
		...(section === undefined ? {} : { section }),
	};
}

/** The pages of the map, then those of its sections, in the order of the map. */
export function docsPages(product: Mapped): DocsPageRef[] {
	return [
		...product.docs.pages.map((entry) => ref(product, entry)),
		...(product.docs.sections ?? []).flatMap((section) =>
			section.pages.map((entry) => ref(product, entry, section.slug)),
		),
	];
}

export function docsRoutes(products: readonly Mapped[]): string[] {
	return products.flatMap((product) => docsPages(product).map((entry) => entry.url));
}

export function editUrl(product: Pick<Product, 'repo' | 'branch'>, file: string): string {
	return `https://github.com/${product.repo}/blob/${product.branch}/${file}`;
}

/** Violations of the rules of a map, one line each; an empty list means the map is valid. */
export function mapProblems(product: Mapped): string[] {
	const problems: string[] = [];
	const report = (subject: string, rule: string) =>
		problems.push(`${product.slug}: ${subject}: ${rule}`);
	const { pages, sections = [] } = product.docs;

	if (!pages.some((entry) => entry.slug === '')) report(product.slug, 'no first page (empty slug)');
	pages.forEach((entry, index) => {
		if (entry.slug === '' && index > 0)
			report(entry.file, 'empty slug on a page that is not first');
	});
	for (const section of sections) {
		for (const entry of section.pages) {
			if (entry.slug === '') report(entry.file, 'empty slug in a section');
		}
	}

	const checkList = (entries: readonly { slug: string; subject: string }[]) => {
		const seen = new Set<string>();
		for (const { slug, subject } of entries) {
			if (slug === '') continue;
			if (!SLUG.test(slug))
				report(subject, `slug "${slug}" is not lowercase letters, digits and hyphens`);
			if (seen.has(slug)) report(subject, `slug "${slug}" repeats in its list`);
			seen.add(slug);
		}
	};
	checkList(pages.map((entry) => ({ slug: entry.slug, subject: entry.file })));
	checkList(sections.map((section) => ({ slug: section.slug, subject: section.slug })));
	for (const section of sections) {
		checkList(section.pages.map((entry) => ({ slug: entry.slug, subject: entry.file })));
		if (pages.some((entry) => entry.slug === section.slug)) {
			report(section.slug, 'section slug is also the slug of a top-level page');
		}
	}

	const files = [...pages, ...sections.flatMap((section) => section.pages)].map(
		(entry) => entry.file,
	);
	const seenFiles = new Set<string>();
	for (const file of files) {
		if (seenFiles.has(file)) report(file, 'file repeats in the map');
		seenFiles.add(file);
		if (file.startsWith('/')) report(file, 'file is absolute');
		if (file.split('/').includes('..')) report(file, 'file climbs out of the repository');
	}
	return problems;
}
