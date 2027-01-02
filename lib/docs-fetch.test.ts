import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { load } from 'js-yaml';
import { afterEach, expect, it, vi } from 'vitest';

import {
	cleanDocs,
	type DocsOutput,
	type DocsProduct,
	type Git,
	openSource,
	sourceEnvName,
	writeDocsIndex,
	writeProductDocs,
} from './docs-fetch';
import { DocsError, type DocsErrorKind } from './docs-transform';

const ACME: DocsProduct = {
	slug: 'acme',
	name: 'Acme Widgets',
	tagline: 'Widgets for tests.',
	repo: 'acme/widgets',
	branch: 'main',
	docs: {
		pages: [
			{ file: 'README.md', slug: '', label: 'Overview' },
			{ file: 'GUIDE.md', slug: 'guide' },
		],
		sections: [
			{
				slug: 'packages',
				title: 'Packages',
				pages: [{ file: 'packages/kit/README.md', slug: 'kit' }],
			},
		],
	},
};
const FILES: Record<string, string> = {
	'README.md':
		'# Acme\n\n![Shot](docs/images/shot.png)\n\nSee the [guide](GUIDE.md) and the [kit](packages/kit) and the [licence](LICENSE).\n',
	'GUIDE.md': '# Guide\n\nText.\n',
	'packages/kit/README.md': '# @acme/kit\n\n![Shot](../../docs/images/shot.png)\n',
	'docs/images/shot.png': 'png-bytes',
	LICENSE: 'text',
	'.github/workflows/site-docs.yml': `name: site docs
on:
  pull_request:
  push:
    branches: [main]
    paths:
      - 'README.md'
      - 'GUIDE.md'
      - 'packages/kit/README.md'
      - 'docs/images/**'
`,
};

const made: string[] = [];
function temp(): string {
	const dir = mkdtempSync(join(tmpdir(), 'docs-fetch-'));
	made.push(dir);
	return dir;
}
/** Writes the files into a temp directory and returns its path. */
function repo(files: Record<string, string>): string {
	const dir = temp();
	for (const [name, body] of Object.entries(files)) {
		mkdirSync(dirname(join(dir, name)), { recursive: true });
		writeFileSync(join(dir, name), body);
	}
	return dir;
}
function out(): DocsOutput {
	const dir = temp();
	return { contentDir: join(dir, 'content/docs'), assetsDir: join(dir, 'public/docs-assets') };
}
const front = (path: string): unknown => {
	const match = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(path, 'utf8'));
	return load(match![1]!);
};
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** What `run` throws; a run that throws nothing yields an error that fails the checks below. */
function thrownBy(run: () => unknown): unknown {
	try {
		run();
	} catch (error) {
		return error;
	}
	return new Error('nothing was thrown');
}
/** The thrown value itself is a DocsError of the kind with the whole message, not just a message that matches. */
function expectDocsError(run: () => unknown, kind: DocsErrorKind, message: string): void {
	const error = thrownBy(run);
	expect(error).toBeInstanceOf(DocsError);
	expect(error).toMatchObject({ kind, message });
}

afterEach(() => {
	for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

it('names the variable of a product', () => {
	expect(sourceEnvName('keepcanon')).toBe('DOCS_SOURCE_KEEPCANON');
	expect(sourceEnvName('plane-bridge')).toBe('DOCS_SOURCE_PLANE_BRIDGE');
});

it('takes a local directory without .git on the branch and never calls git', () => {
	const dir = repo(FILES);
	const git = vi.fn();
	const source = openSource(ACME, { DOCS_SOURCE_ACME: dir }, git);
	expect(source).toMatchObject({ dir, ref: 'main', local: true });
	expect(git).not.toHaveBeenCalled();
});

it('takes the commit of a local clone', () => {
	const dir = repo({ ...FILES, '.git/HEAD': 'ref: refs/heads/main\n' });
	const git = vi.fn(() => ({ code: 0, stdout: 'abc1234def\n', stderr: '' }));
	expect(openSource(ACME, { DOCS_SOURCE_ACME: dir }, git).ref).toBe('abc1234def');
	expect(git).toHaveBeenCalledWith(['-C', dir, 'rev-parse', 'HEAD']);
});

it('falls back to the branch when git cannot name the commit of a local clone', () => {
	const dir = repo({ ...FILES, '.git/HEAD': 'ref: refs/heads/main\n' });
	const git = vi.fn(() => ({
		code: 128,
		stdout: 'not-a-commit\n',
		stderr: 'fatal: not a git repository',
	}));
	expect(openSource(ACME, { DOCS_SOURCE_ACME: dir }, git).ref).toBe('main');
});

it('fails with source-missing for an empty variable and never calls git', () => {
	const git = vi.fn();
	expectDocsError(
		() => openSource(ACME, { DOCS_SOURCE_ACME: '' }, git),
		'source-missing',
		'DOCS_SOURCE_ACME: source-missing: the variable is empty',
	);
	expect(git).not.toHaveBeenCalled();
});

it('fails with source-missing and the name of the variable', () => {
	expectDocsError(
		() => openSource(ACME, { DOCS_SOURCE_ACME: '/no/such/dir' }, vi.fn()),
		'source-missing',
		'DOCS_SOURCE_ACME: source-missing: /no/such/dir',
	);
});

it('fails with source-missing when the variable names a file', () => {
	const file = join(repo(FILES), 'GUIDE.md');
	expectDocsError(
		() => openSource(ACME, { DOCS_SOURCE_ACME: file }, vi.fn()),
		'source-missing',
		`DOCS_SOURCE_ACME: source-missing: ${file}`,
	);
});

it('leaves a local directory in place on close', () => {
	const dir = repo(FILES);
	openSource(ACME, { DOCS_SOURCE_ACME: dir }, vi.fn()).close();
	expect(existsSync(dir)).toBe(true);
});

it('clones the branch of the repository when no variable is set, and removes the clone on close', () => {
	const calls: (readonly string[])[] = [];
	const git: Git = (args) => {
		calls.push(args);
		return { code: 0, stdout: args[0] === 'clone' ? '' : 'abc1234def\n', stderr: '' };
	};
	const source = openSource(ACME, {}, git);
	expect(calls[0]).toEqual([
		'clone',
		'--depth',
		'1',
		'--single-branch',
		'--branch',
		'main',
		'https://github.com/acme/widgets.git',
		source.dir,
	]);
	expect(calls[1]).toEqual(['-C', source.dir, 'rev-parse', 'HEAD']);
	expect(source).toMatchObject({ ref: 'abc1234def', local: false });
	expect(existsSync(source.dir)).toBe(true);
	source.close();
	expect(existsSync(source.dir)).toBe(false);
});

it('fails with fetch-failed, the last line of git and no clone left', () => {
	let dir = '';
	const git: Git = (args) => {
		dir = args.at(-1)!;
		return { code: 128, stdout: '', stderr: 'Cloning…\nfatal: repository not found\n\n' };
	};
	expectDocsError(
		() => openSource(ACME, {}, git),
		'fetch-failed',
		'acme/widgets: fetch-failed: fatal: repository not found',
	);
	expect(dir).not.toBe('');
	expect(existsSync(dir)).toBe(false);
});

it('fails with fetch-failed and no clone left when the commit of the clone is unknown', () => {
	let dir = '';
	const git: Git = (args) => {
		if (args[0] === 'clone') {
			dir = args.at(-1)!;
			return { code: 0, stdout: '', stderr: '' };
		}
		return { code: 1, stdout: '', stderr: 'fatal: bad revision' };
	};
	expectDocsError(
		() => openSource(ACME, {}, git),
		'fetch-failed',
		'acme/widgets: fetch-failed: fatal: bad revision',
	);
	expect(existsSync(dir)).toBe(false);
});

it('fails with fetch-failed when git names a commit but exits non-zero', () => {
	const git: Git = (args) =>
		args[0] === 'clone'
			? { code: 0, stdout: '', stderr: '' }
			: { code: 1, stdout: 'abc1234def\n', stderr: 'fatal: bad object HEAD' };
	expectDocsError(
		() => openSource(ACME, {}, git),
		'fetch-failed',
		'acme/widgets: fetch-failed: fatal: bad object HEAD',
	);
});

it('fails with fetch-failed and the reason when git cannot be run at all', () => {
	// An empty directory as the only place to look for programs: `git` is not found.
	vi.stubEnv('PATH', temp());
	try {
		expectDocsError(
			() => openSource(ACME, {}),
			'fetch-failed',
			'acme/widgets: fetch-failed: spawnSync git ENOENT',
		);
	} finally {
		vi.unstubAllEnvs();
	}
});

it('writes the pages, the menus and one copy of an image two pages share', () => {
	const target = out();
	expect(writeProductDocs(ACME, { dir: repo(FILES), ref: 'abc1234def' }, target)).toEqual({
		pages: 3,
		assets: 1,
	});
	const at = (path: string) => join(target.contentDir, 'acme', path);
	expect(front(at('index.md'))).toEqual({ title: 'Acme' });
	expect(front(at('packages/kit.md'))).toEqual({ title: '@acme/kit' });
	expect(readFileSync(at('index.md'), 'utf8')).toContain('](/docs/acme/guide)');
	expect(readFileSync(at('index.md'), 'utf8')).toContain('](/docs/acme/packages/kit)');
	expect(readFileSync(at('index.md'), 'utf8')).toContain(
		'](/docs-assets/acme/docs/images/shot.png)',
	);
	expect(readFileSync(at('index.md'), 'utf8')).toContain(
		'](https://github.com/acme/widgets/blob/abc1234def/LICENSE)',
	);
	expect(existsSync(at('guide.md'))).toBe(true);
	expect(json(at('meta.json'))).toEqual({
		title: 'Acme Widgets',
		description: 'Widgets for tests.',
		root: true,
		pages: ['index', 'guide', '---Packages---', '...packages'],
	});
	expect(json(at('packages/meta.json'))).toEqual({ title: 'Packages', pages: ['kit'] });
	expect(readFileSync(join(target.assetsDir, 'acme/docs/images/shot.png'), 'utf8')).toBe(
		'png-bytes',
	);
});

it('writes frontmatter with the title only, an empty line and the body', () => {
	const target = out();
	const dir = repo({ ...FILES, 'GUIDE.md': '# Guide: a "tricky" title\n\nText.\n' });
	writeProductDocs(ACME, { dir, ref: 'main' }, target);
	const text = readFileSync(join(target.contentDir, 'acme/guide.md'), 'utf8');
	expect(front(join(target.contentDir, 'acme/guide.md'))).toEqual({
		title: 'Guide: a "tricky" title',
	});
	expect(text.split('\n---\n\n')[1]).toBe('Text.\n');
	expect(text.startsWith('---\n')).toBe(true);
});

it('keeps a long title on one line of the frontmatter', () => {
	const target = out();
	const title = 'A title of many words '.repeat(8).trim();
	const dir = repo({ ...FILES, 'GUIDE.md': `# ${title}\n\nText.\n` });
	writeProductDocs(ACME, { dir, ref: 'main' }, target);
	expect(readFileSync(join(target.contentDir, 'acme/guide.md'), 'utf8')).toContain(
		`title: ${title}\n`,
	);
});

it('writes a product without sections as a flat menu', () => {
	const target = out();
	const flat: DocsProduct = { ...ACME, docs: { pages: ACME.docs.pages } };
	writeProductDocs(flat, { dir: repo(FILES), ref: 'main' }, target);
	expect(json(join(target.contentDir, 'acme/meta.json'))).toMatchObject({
		pages: ['index', 'guide'],
	});
	expect(existsSync(join(target.contentDir, 'acme/packages'))).toBe(false);
});

it('fails with missing-file for a map file that is gone or is a symbolic link', () => {
	const { 'GUIDE.md': _gone, ...rest } = FILES;
	expectDocsError(
		() => writeProductDocs(ACME, { dir: repo(rest), ref: 'main' }, out()),
		'missing-file',
		'GUIDE.md: missing-file: not a regular file in the source',
	);
	const dir = repo(rest);
	symlinkSync(join(dir, 'README.md'), join(dir, 'GUIDE.md'));
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-file',
		'GUIDE.md: missing-file: not a regular file in the source',
	);
});

it('fails with missing-file for a map file that is a directory', () => {
	const { 'GUIDE.md': _gone, ...rest } = FILES;
	const dir = repo({ ...rest, 'GUIDE.md/x': 'x' });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-file',
		'GUIDE.md: missing-file: not a regular file in the source',
	);
});

it('lets an error of the transform through', () => {
	const dir = repo({ ...FILES, 'GUIDE.md': '# Guide\n\n[x](./nope.md)\n' });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'broken-link',
		'GUIDE.md:3: broken-link: ./nope.md',
	);
});

it('writes nothing of a product whose page fails', () => {
	const target = out();
	const dir = repo({ ...FILES, 'GUIDE.md': '# Guide\n\n[x](./nope.md)\n' });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, target),
		'broken-link',
		'GUIDE.md:3: broken-link: ./nope.md',
	);
	expect(existsSync(target.contentDir)).toBe(false);
	expect(existsSync(target.assetsDir)).toBe(false);
});

it('treats a symbolic link in the source as a missing path for the transform', () => {
	const dir = repo(FILES);
	symlinkSync(join(dir, 'GUIDE.md'), join(dir, 'LINKED.md'));
	writeFileSync(join(dir, 'GUIDE.md'), '# Guide\n\n[x](LINKED.md)\n');
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'broken-link',
		'GUIDE.md:3: broken-link: LINKED.md',
	);
});

it('reads a symbolic link in a directory of an image path as a missing path', () => {
	const outside = repo({ 'shot.png': 'secret' });
	const dir = repo({ ...FILES, 'README.md': '# Acme\n\n![x](linked/shot.png)\n' });
	symlinkSync(outside, join(dir, 'linked'));
	const target = out();
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, target),
		'missing-image',
		'README.md:3: missing-image: linked/shot.png',
	);
	expect(existsSync(join(target.assetsDir, 'acme/linked'))).toBe(false);
});

it('reads a map file under a linked directory as missing', () => {
	const outside = repo({ 'kit/README.md': '# Outside\n' });
	const { 'packages/kit/README.md': _gone, ...rest } = FILES;
	const dir = repo({ ...rest, 'README.md': '# Acme\n\nText.\n' });
	symlinkSync(outside, join(dir, 'packages'));
	const target = out();
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, target),
		'missing-file',
		'packages/kit/README.md: missing-file: not a regular file in the source',
	);
	expect(existsSync(target.contentDir)).toBe(false);
});

it('works on a source directory that is itself reached through a symbolic link', () => {
	const link = join(temp(), 'root');
	symlinkSync(repo(FILES), link);
	const target = out();
	expect(writeProductDocs(ACME, { dir: link, ref: 'main' }, target)).toEqual({
		pages: 3,
		assets: 1,
	});
	expect(existsSync(join(target.assetsDir, 'acme/docs/images/shot.png'))).toBe(true);
});

it('removes what an earlier run left and accepts missing directories', () => {
	const target = out();
	mkdirSync(join(target.contentDir, 'old'), { recursive: true });
	writeFileSync(join(target.contentDir, 'old/page.md'), 'x');
	mkdirSync(join(target.assetsDir, 'old'), { recursive: true });
	writeFileSync(join(target.assetsDir, 'old/shot.png'), 'x');
	cleanDocs(target);
	expect(existsSync(target.contentDir)).toBe(false);
	expect(existsSync(target.assetsDir)).toBe(false);
	expect(() => cleanDocs(target)).not.toThrow();
});

it('writes the order of the products', () => {
	const target = out();
	writeDocsIndex([{ slug: 'b' }, { slug: 'a' }], target);
	expect(json(join(target.contentDir, 'meta.json'))).toEqual({ pages: ['b', 'a'] });
});

const workflow = (...paths: string[]) =>
	`on:\n  push:\n    paths:\n${paths.map((p) => `      - '${p}'\n`).join('')}`;

it('fails with missing-push-path for a map file the push paths leave out', () => {
	const dir = repo({
		...FILES,
		'.github/workflows/site-docs.yml': workflow('README.md', 'packages/**', 'docs/images/**'),
	});
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-push-path',
		'.github/workflows/site-docs.yml: missing-push-path: GUIDE.md',
	);
});
it('fails with missing-push-path for an image the push paths leave out', () => {
	// Only packages/kit/README.md shows the image, as ../../docs/images/shot.png.
	const dir = repo({
		...FILES,
		'README.md': '# Acme\n\nSee the [guide](GUIDE.md).\n',
		'.github/workflows/site-docs.yml': workflow('*.md', 'packages/**'),
	});
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-push-path',
		'.github/workflows/site-docs.yml: missing-push-path: docs/images/shot.png',
	);
});
it('fails with missing-workflow when the product has no site docs workflow', () => {
	const { '.github/workflows/site-docs.yml': _gone, ...rest } = FILES;
	expectDocsError(
		() => writeProductDocs(ACME, { dir: repo(rest), ref: 'main' }, out()),
		'missing-workflow',
		'.github/workflows/site-docs.yml: missing-workflow: not a regular file in the source',
	);
});
it('fails with missing-workflow when the workflow has no push paths', () => {
	const dir = repo({ ...FILES, '.github/workflows/site-docs.yml': 'on:\n  pull_request:\n' });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-workflow',
		'.github/workflows/site-docs.yml: missing-workflow: no list on.push.paths',
	);
});
it('names the first uncovered file of the map, in the order of the map', () => {
	const dir = repo({ ...FILES, '.github/workflows/site-docs.yml': workflow('docs/images/**') });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-push-path',
		'.github/workflows/site-docs.yml: missing-push-path: README.md',
	);
});
it('names an uncovered map file before an uncovered image', () => {
	const dir = repo({ ...FILES, '.github/workflows/site-docs.yml': workflow('GUIDE.md') });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-push-path',
		'.github/workflows/site-docs.yml: missing-push-path: README.md',
	);
});
it('names the first uncovered image in the order of first appearance', () => {
	const dir = repo({
		...FILES,
		'README.md': '# Acme\n\n![b](pics/b.png)\n\n![a](pics/a.png)\n\n[guide](GUIDE.md)\n',
		'packages/kit/README.md': '# @acme/kit\n',
		'pics/a.png': 'a',
		'pics/b.png': 'b',
		'.github/workflows/site-docs.yml': workflow('*.md', 'packages/**'),
	});
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-push-path',
		'.github/workflows/site-docs.yml: missing-push-path: pics/b.png',
	);
});
it('fails with missing-workflow when the workflow path is a directory', () => {
	const { '.github/workflows/site-docs.yml': _gone, ...rest } = FILES;
	const dir = repo({ ...rest, '.github/workflows/site-docs.yml/x': 'x' });
	expectDocsError(
		() => writeProductDocs(ACME, { dir, ref: 'main' }, out()),
		'missing-workflow',
		'.github/workflows/site-docs.yml: missing-workflow: not a regular file in the source',
	);
});
it('writes nothing of a product whose push paths fall short', () => {
	const target = out();
	const dir = repo({ ...FILES, '.github/workflows/site-docs.yml': workflow('README.md') });
	expect(() => writeProductDocs(ACME, { dir, ref: 'main' }, target)).toThrow(DocsError);
	expect(existsSync(target.contentDir)).toBe(false);
	expect(existsSync(target.assetsDir)).toBe(false);
});
