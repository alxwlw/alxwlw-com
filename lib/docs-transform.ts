import type { Definition, Heading, Image, Link, Nodes, Parent, PhrasingContent, Root } from 'mdast';
import { toString } from 'mdast-util-to-string';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import { EXIT, visit } from 'unist-util-visit';

export type DocsErrorKind =
	| 'missing-title'
	| 'broken-link'
	| 'outside-repo'
	| 'missing-image'
	| 'unsupported-image'
	| 'unsupported-html'
	| 'unsupported-reference'
	// thrown by the fetch step, not by this module
	| 'missing-file'
	| 'source-missing'
	| 'fetch-failed'
	| 'missing-workflow'
	| 'missing-push-path';

export class DocsError extends Error {
	/** `where` is 'README.md:12' (the file and the line of the node) or 'README.md'. */
	constructor(
		readonly kind: DocsErrorKind,
		readonly where: string,
		detail: string,
	) {
		super(`${where}: ${kind}: ${detail}`);
		this.name = 'DocsError';
	}
}

export interface DocContext {
	/** `slug` of the product in the list. */
	product: string;
	/** `owner/name` on GitHub. */
	repo: string;
	/** The commit the docs are built from; the branch name when the source has no commit. */
	ref: string;
	/** Path of this file in the repository, with `/`. */
	file: string;
	/** Path of a file in the repository → address of its page, for every page of the product's map. */
	pages: ReadonlyMap<string, string>;
	/** What lies at a path of the repository; the root is the path `''`. */
	entryKind(path: string): 'file' | 'dir' | undefined;
}
export interface DocAsset {
	/** Path of the image in the repository. */
	from: string;
	/** Address on the site. */
	url: string;
}
export interface DocResult {
	title: string;
	/** Markdown without the page heading and without frontmatter. */
	body: string;
	assets: DocAsset[];
}

export function assetUrl(product: string, repoPath: string): string {
	return `/docs-assets/${product}/${repoPath}`;
}

const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const HTML_DETAIL = 40;

/** The only files that become docs assets are raster images: `<non-empty stem>.<extension>` with an allowed extension, and no `?` or `#` anywhere in the path. */
const IMAGE_NAME = /^[^/]+\.(png|jpg|jpeg|gif|webp|avif)$/i;
const isImagePath = (path: string) =>
	!/[?#]/.test(path) && IMAGE_NAME.test(path.slice(path.lastIndexOf('/') + 1));

/**
 * An html node that is comments and whitespace alone: one comment, or several set apart by blanks or
 * breaks. One forward pass, no backtracking pattern, so that an unterminated `<!--` repeated many times costs
 * no more than its length. A comment a browser does not end the way `-->` suggests (`<!-->`, `<!--->`, a
 * `--!>` inside) is no comment here: its text would show.
 */
function isCommentsOnly(html: string): boolean {
	let at = 0;
	for (;;) {
		while (at < html.length && /\s/.test(html.charAt(at))) at++;
		if (at === html.length) return true;
		if (!html.startsWith('<!--', at)) return false;
		at += 4;
		if (html.startsWith('>', at) || html.startsWith('->', at)) return false;
		const end = html.indexOf('-->', at);
		if (end === -1 || html.slice(at, end).includes('--!>')) return false;
		at = end + 3;
	}
}

/** A target with a scheme or `//`: not a path of the repository. */
const isAbsolute = (url: string) => SCHEME.test(url) || url.startsWith('//');

function isBadge(url: string): boolean {
	if (!isAbsolute(url)) return false;
	try {
		const parsed = new URL(url, 'https://base.invalid');
		return parsed.hostname === 'img.shields.io' || parsed.pathname.endsWith('/badge.svg');
	} catch {
		return false;
	}
}

const isBadgeImage = (node: PhrasingContent): node is Image =>
	node.type === 'image' && isBadge(node.url);
const isBlank = (node: PhrasingContent) => node.type === 'text' && node.value.trim() === '';

/** Drops badges, the links that held only badges, HTML comments, and the paragraphs this leaves empty. */
function dropBadgesAndComments(parent: Parent): void {
	const kept: Parent['children'] = [];
	for (const child of parent.children) {
		if (child.type === 'html' && isCommentsOnly(child.value)) continue;
		if (isBadgeImage(child as PhrasingContent)) continue;
		if (child.type === 'link') {
			const inner = child.children;
			if (inner.some(isBadgeImage) && inner.every((part) => isBadgeImage(part) || isBlank(part)))
				continue;
		}
		if ('children' in child) {
			dropBadgesAndComments(child);
			// A paragraph cannot be blank in the source, so a blank one is what the drops left.
			if (child.type === 'paragraph' && child.children.every(isBlank)) continue;
		}
		kept.push(child);
	}
	parent.children = kept;
}

interface Target {
	path: string;
	anchor: string;
}

export function transformDoc(markdown: string, context: DocContext): DocResult {
	const { product, repo, ref, file, pages, entryKind } = context;
	const fail = (kind: DocsErrorKind, node: Nodes | undefined, detail: string): never => {
		const line = node?.position?.start.line;
		throw new DocsError(kind, line === undefined ? file : `${file}:${line}`, detail);
	};

	const tree: Root = unified().use(remarkParse).use(remarkGfm).parse(markdown);

	// 1. The title: the first level-1 heading, taken out of the tree.
	const found: { title?: string } = {};
	visit(tree, 'heading', (node: Heading, index, parent) => {
		if (node.depth !== 1 || parent === undefined || index === undefined) return;
		found.title = toString(node).trim();
		parent.children.splice(index, 1);
		return EXIT;
	});
	const title = found.title;
	if (title === undefined || title === '')
		return fail('missing-title', undefined, 'no level-1 heading');

	dropBadgesAndComments(tree);

	// 2. A relative target resolved to a path of the repository.
	const resolve = (node: Nodes, url: string): Target => {
		const hash = url.indexOf('#');
		const raw = hash === -1 ? url : url.slice(0, hash);
		const anchor = hash === -1 ? '' : url.slice(hash);
		let decoded: string;
		try {
			decoded = decodeURIComponent(raw);
		} catch {
			return fail('broken-link', node, url);
		}
		const stack = decoded.startsWith('/') ? [] : file.split('/').slice(0, -1);
		for (const part of decoded.split('/')) {
			if (part === '' || part === '.') continue;
			if (part !== '..') {
				stack.push(part);
				continue;
			}
			if (stack.length === 0) return fail('outside-repo', node, url);
			stack.pop();
		}
		return { path: stack.join('/'), anchor };
	};
	const repoUrl = (kind: 'tree' | 'blob', path: string) =>
		`https://github.com/${repo}/${kind}/${ref}${path === '' ? '' : `/${path.split('/').map(encodeURIComponent).join('/')}`}`;

	// 3. Links and definitions.
	const rewriteLink = (node: Link | Definition) => {
		if (isAbsolute(node.url) || node.url.startsWith('#')) return;
		if (node.url === '') fail('broken-link', node, node.url);
		const { path, anchor } = resolve(node, node.url);
		const page = pages.get(path);
		if (page !== undefined) {
			node.url = page + anchor;
			return;
		}
		const kind = entryKind(path);
		if (kind === 'dir') {
			const readme = pages.get(path === '' ? 'README.md' : `${path}/README.md`);
			node.url = (readme ?? repoUrl('tree', path)) + anchor;
		} else if (kind === 'file') {
			node.url = repoUrl('blob', path) + anchor;
		} else {
			fail('broken-link', node, node.url);
		}
	};

	// 4. Images.
	const assets = new Map<string, DocAsset>();
	const rewriteImage = (node: Image) => {
		if (isAbsolute(node.url) || node.url.startsWith('#')) return;
		// The target is read once: the path that is checked here is the path that is looked up, copied and
		// linked, so what is not a raster image is never copied, whether it exists or not. A `?` or `#` is
		// no part of a path of ours, written or percent-escaped.
		if (!isImagePath(node.url)) fail('unsupported-image', node, node.url);
		const { path } = resolve(node, node.url);
		if (!isImagePath(path)) fail('unsupported-image', node, node.url);
		if (entryKind(path) !== 'file') fail('missing-image', node, node.url);
		const url = assetUrl(product, path);
		if (!assets.has(path)) assets.set(path, { from: path, url });
		node.url = url;
	};

	visit(tree, (node) => {
		switch (node.type) {
			case 'link':
			case 'definition':
				rewriteLink(node);
				break;
			case 'image':
				rewriteImage(node);
				break;
			case 'imageReference':
				fail(
					'unsupported-reference',
					node,
					markdown.slice(node.position?.start.offset, node.position?.end.offset),
				);
				break;
			case 'html':
				fail('unsupported-html', node, node.value.slice(0, HTML_DETAIL));
				break;
		}
	});

	const body = unified().use(remarkGfm).use(remarkStringify).stringify(tree);

	return { title, body, assets: [...assets.values()] };
}
