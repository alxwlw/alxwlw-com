import { spawnSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { dump } from 'js-yaml';

import { docsPages } from './docs-map';
import { type DocAsset, DocsError, transformDoc } from './docs-transform';
import type { Product } from './products';
import { matchesPushPaths, pushPaths } from './push-paths';

/** The workflow of a product that rebuilds the site when its docs change. */
export const SITE_DOCS_WORKFLOW = '.github/workflows/site-docs.yml';

export interface DocsOutput {
	contentDir: string;
	assetsDir: string;
}
/** Relative to the working directory: the root of the repository during a build. */
export const DOCS_OUTPUT: DocsOutput = {
	contentDir: 'content/docs',
	assetsDir: 'public/docs-assets',
};

export type DocsProduct = Pick<Product, 'slug' | 'name' | 'tagline' | 'repo' | 'branch' | 'docs'>;

/** 'plane-bridge' → 'DOCS_SOURCE_PLANE_BRIDGE'. */
export function sourceEnvName(slug: string): string {
	return `DOCS_SOURCE_${slug.toUpperCase().replaceAll('-', '_')}`;
}

export interface DocsSource {
	dir: string;
	ref: string;
	/** The source is a directory named by an environment variable. */
	local: boolean;
	/** Removes the temporary clone; does nothing for a local directory. */
	close(): void;
}
export type Git = (args: readonly string[]) => { code: number; stdout: string; stderr: string };

/** Runs `git` without ever waiting for a password. */
const runGit: Git = (args) => {
	const result = spawnSync('git', [...args], {
		encoding: 'utf8',
		env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
	});
	return {
		code: result.status ?? 1,
		stdout: result.stdout ?? '',
		stderr: result.stderr || result.error?.message || '',
	};
};

const lastLine = (text: string) =>
	text
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line !== '')
		.at(-1) ?? 'no output';

export function openSource(
	product: DocsProduct,
	env: Record<string, string | undefined>,
	git: Git = runGit,
): DocsSource {
	const name = sourceEnvName(product.slug);
	const value = env[name];
	// An empty value is as silent a pass as a misspelt name: only an absent variable means a clone.
	if (value !== undefined) {
		if (value === '') throw new DocsError('source-missing', name, 'the variable is empty');
		if (!statSync(value, { throwIfNoEntry: false })?.isDirectory()) {
			throw new DocsError('source-missing', name, value);
		}
		const head = existsSync(join(value, '.git'))
			? git(['-C', value, 'rev-parse', 'HEAD'])
			: undefined;
		const commit = head?.code === 0 ? head.stdout.trim() : '';
		return { dir: value, ref: commit || product.branch, local: true, close() {} };
	}

	const dir = mkdtempSync(join(tmpdir(), `docs-${product.slug}-`));
	const close = () => rmSync(dir, { recursive: true, force: true });
	const failed = (stderr: string) => {
		close();
		return new DocsError('fetch-failed', product.repo, lastLine(stderr));
	};
	const clone = git([
		'clone',
		'--depth',
		'1',
		'--single-branch',
		'--branch',
		product.branch,
		`https://github.com/${product.repo}.git`,
		dir,
	]);
	if (clone.code !== 0) throw failed(clone.stderr);
	const head = git(['-C', dir, 'rev-parse', 'HEAD']);
	const commit = head.stdout.trim();
	if (head.code !== 0 || commit === '') throw failed(head.stderr);
	return { dir, ref: commit, local: false, close };
}

export function cleanDocs(out: DocsOutput): void {
	rmSync(out.contentDir, { recursive: true, force: true });
	rmSync(out.assetsDir, { recursive: true, force: true });
}

function writeText(path: string, text: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}
const writeJson = (path: string, value: unknown) =>
	writeText(path, `${JSON.stringify(value, null, '\t')}\n`);

export function writeProductDocs(
	product: DocsProduct,
	source: Pick<DocsSource, 'dir' | 'ref'>,
	out: DocsOutput,
): { pages: number; assets: number } {
	const refs = docsPages(product);
	const pages = new Map(refs.map((entry) => [entry.file, entry.url]));
	// The root is resolved once, being allowed to lie behind a link. Below it every part of a path is looked at
	// without following links, so that nothing is taken from outside the source directory.
	const base = realpathSync(source.dir);
	const kindAt = (path: string): 'file' | 'dir' | undefined => {
		let at = base;
		for (const part of path.split('/').filter((name) => name !== '' && name !== '.')) {
			const stat = lstatSync(at, { throwIfNoEntry: false });
			if (!stat?.isDirectory()) return undefined;
			at = join(at, part);
		}
		const stat = lstatSync(at, { throwIfNoEntry: false });
		return stat?.isDirectory() ? 'dir' : stat?.isFile() ? 'file' : undefined;
	};

	// Everything is transformed before anything is written: a failing page leaves nothing of the product.
	const written: { path: string; text: string }[] = [];
	const assets = new Map<string, DocAsset>();
	for (const entry of refs) {
		if (kindAt(entry.file) !== 'file') {
			throw new DocsError('missing-file', entry.file, 'not a regular file in the source');
		}
		const result = transformDoc(readFileSync(join(base, entry.file), 'utf8'), {
			product: product.slug,
			repo: product.repo,
			ref: source.ref,
			file: entry.file,
			pages,
			entryKind: kindAt,
		});
		const rest = entry.slugs.slice(1);
		const path = rest.length === 0 ? 'index.md' : `${rest.join('/')}.md`;
		const frontmatter = dump({ title: result.title }, { lineWidth: -1 });
		written.push({
			path: join(out.contentDir, product.slug, path),
			text: `---\n${frontmatter}---\n\n${result.body}`,
		});
		for (const asset of result.assets) assets.set(asset.from, asset);
	}

	// A file of the map outside `on.push.paths` is an edit that would not rebuild the site: it stops the build here.
	if (kindAt(SITE_DOCS_WORKFLOW) !== 'file') {
		throw new DocsError('missing-workflow', SITE_DOCS_WORKFLOW, 'not a regular file in the source');
	}
	const patterns = pushPaths(readFileSync(join(base, SITE_DOCS_WORKFLOW), 'utf8'));
	if (patterns === undefined) {
		throw new DocsError('missing-workflow', SITE_DOCS_WORKFLOW, 'no list on.push.paths');
	}
	const uncovered = [...refs.map((entry) => entry.file), ...assets.keys()].find(
		(path) => !matchesPushPaths(path, patterns),
	);
	if (uncovered !== undefined)
		throw new DocsError('missing-push-path', SITE_DOCS_WORKFLOW, uncovered);

	for (const page of written) writeText(page.path, page.text);
	for (const { from } of assets.values()) {
		const target = join(out.assetsDir, product.slug, from);
		mkdirSync(dirname(target), { recursive: true });
		copyFileSync(join(base, from), target);
	}

	const top = product.docs.pages.map((entry) => (entry.slug === '' ? 'index' : entry.slug));
	const sections = product.docs.sections ?? [];
	const root = join(out.contentDir, product.slug);
	writeJson(join(root, 'meta.json'), {
		title: product.name,
		description: product.tagline,
		root: true,
		pages: [
			...top,
			...sections.flatMap((section) => [`---${section.title}---`, `...${section.slug}`]),
		],
	});
	for (const section of sections) {
		writeJson(join(root, section.slug, 'meta.json'), {
			title: section.title,
			pages: section.pages.map((entry) => entry.slug),
		});
	}
	return { pages: refs.length, assets: assets.size };
}

export function writeDocsIndex(products: readonly Pick<Product, 'slug'>[], out: DocsOutput): void {
	writeJson(join(out.contentDir, 'meta.json'), { pages: products.map((product) => product.slug) });
}
