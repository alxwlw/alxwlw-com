import { spawnSync } from 'node:child_process';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { sourceEnvName } from '../lib/docs-fetch';
import { docsPages } from '../lib/docs-map';
import { PRODUCTS } from '../lib/products';

const SCRIPT = resolve(import.meta.dirname, 'fetch-docs.mts');
// The tool shim of the toolchain picks its version from the working directory, and the script runs in a
// temp directory: resolve the real binary once, from the repository.
const BUN = spawnSync('bun', ['--print', 'process.execPath'], {
	cwd: resolve(import.meta.dirname, '..'),
	encoding: 'utf8',
}).stdout.trim();

const made: string[] = [];
let cwd = '';

beforeEach(() => {
	cwd = mkdtempSync(join(tmpdir(), 'fetch-docs-'));
	made.push(cwd);
});
afterEach(() => {
	for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** One directory per product, holding a file for every page of its real map. */
function sources(): { env: Record<string, string>; dirs: Record<string, string> } {
	const env: Record<string, string> = {};
	const dirs: Record<string, string> = {};
	for (const product of PRODUCTS) {
		const dir = mkdtempSync(join(tmpdir(), `fetch-docs-${product.slug}-`));
		made.push(dir);
		const files = docsPages(product).map(({ file }) => file);
		for (const file of files) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), `# ${file}\n\nText.\n`);
		}
		const workflow = join(dir, '.github/workflows/site-docs.yml');
		mkdirSync(dirname(workflow), { recursive: true });
		writeFileSync(
			workflow,
			`on:\n  push:\n    paths:\n${files.map((file) => `      - '${file}'\n`).join('')}`,
		);
		env[sourceEnvName(product.slug)] = dir;
		dirs[product.slug] = dir;
	}
	return { env, dirs };
}

function run(where: string, extra: Record<string, string>) {
	expect(BUN).not.toBe('');
	const inherited = Object.entries(process.env).filter(
		([name]) => !name.startsWith('DOCS_SOURCE_'),
	);
	// Next types NODE_ENV as required; a copy of the environment keeps whatever it had.
	const env = { ...Object.fromEntries(inherited), ...extra } as NodeJS.ProcessEnv;
	// A step that never ends is killed here and turns the test red instead of stalling the run.
	const result = spawnSync(BUN, [SCRIPT], {
		cwd: where,
		env,
		encoding: 'utf8',
		timeout: 20_000,
	});
	expect(result.signal, 'the step was killed: it did not end in 20 s').toBeNull();
	return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

it('writes the docs of every product from local directories and exits 0', () => {
	const { env } = sources();
	const result = run(cwd, env);
	expect(result.stderr).toBe('');
	expect(result.code).toBe(0);
	expect(result.stdout.trim().split('\n')).toEqual([
		'docs ok: cc-switch-web pages=2 images=0 ref=main local',
		'docs ok: keepcanon pages=8 images=0 ref=main local',
		'docs ok: canon pages=4 images=0 ref=main local',
		'docs ok: wf-sync pages=1 images=0 ref=main local',
		'docs ok: plane-bridge pages=8 images=0 ref=main local',
	]);
	expect(existsSync(join(cwd, 'content/docs/canon/packages/tsconfig.md'))).toBe(true);
	expect(JSON.parse(readFileSync(join(cwd, 'content/docs/meta.json'), 'utf8'))).toEqual({
		pages: ['cc-switch-web', 'keepcanon', 'canon', 'wf-sync', 'plane-bridge'],
	});
});

it('prints the first seven characters of the commit of a local clone', () => {
	const { env, dirs } = sources();
	const git = (...args: string[]) =>
		spawnSync(
			'git',
			['-C', dirs.keepcanon!, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args],
			{
				encoding: 'utf8',
			},
		).stdout.trim();
	git('init', '-q');
	git('add', '.');
	git('commit', '-q', '-m', 'docs');
	const commit = git('rev-parse', 'HEAD');
	expect(commit).toMatch(/^[0-9a-f]{40}$/);
	const result = run(cwd, env);
	expect(result.code).toBe(0);
	expect(result.stdout).toContain(
		`docs ok: keepcanon pages=8 images=0 ref=${commit.slice(0, 7)} local\n`,
	);
});

it('exits 1 and names the product, the file, the line and the cause of a broken link', () => {
	const { env, dirs } = sources();
	writeFileSync(join(dirs.keepcanon!, 'README.md'), '# keepcanon\n\n[x](./nope.md)\n');
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: keepcanon: README.md:3: broken-link: ./nope.md');
});

it('exits 1 for a map file that is gone', () => {
	const { env, dirs } = sources();
	rmSync(join(dirs.keepcanon!, 'GLOSSARY.md'));
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: keepcanon: GLOSSARY.md: missing-file');
});

it('exits 1 and names the variable that points nowhere', () => {
	const { env } = sources();
	const result = run(cwd, { ...env, DOCS_SOURCE_KEEPCANON: join(cwd, 'no-such-dir') });
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: keepcanon: DOCS_SOURCE_KEEPCANON: source-missing');
});

it('exits 1 for a variable that is set but empty', () => {
	const { env } = sources();
	const result = run(cwd, { ...env, DOCS_SOURCE_KEEPCANON: '' });
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: keepcanon: DOCS_SOURCE_KEEPCANON: source-missing');
});

it('exits 1 for a DOCS_SOURCE_ variable that names no product', () => {
	const { env } = sources();
	const result = run(cwd, { ...env, DOCS_SOURCE_KEEPCANONN: join(cwd, 'x') });
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: DOCS_SOURCE_KEEPCANONN: no such product');
	expect(existsSync(join(cwd, 'content/docs'))).toBe(false);
});

it('leaves nothing of an earlier run', () => {
	const { env } = sources();
	mkdirSync(join(cwd, 'content/docs/gone'), { recursive: true });
	writeFileSync(join(cwd, 'content/docs/gone/page.md'), '---\ntitle: Gone\n---\n');
	mkdirSync(join(cwd, 'public/docs-assets/gone'), { recursive: true });
	writeFileSync(join(cwd, 'public/docs-assets/gone/shot.png'), 'x');
	expect(run(cwd, env).code).toBe(0);
	expect(existsSync(join(cwd, 'content/docs/gone'))).toBe(false);
	expect(existsSync(join(cwd, 'public/docs-assets/gone'))).toBe(false);
});

it('leaves no pages behind when a product fails after others were written', () => {
	const { env, dirs } = sources();
	rmSync(join(dirs['plane-bridge']!, 'README.md'));
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: plane-bridge: README.md: missing-file');
	expect(existsSync(join(cwd, 'content/docs'))).toBe(false);
	expect(existsSync(join(cwd, 'public/docs-assets'))).toBe(false);
});

it('exits 1 for an image that is a script and leaves no file of it under the assets', () => {
	const { env, dirs } = sources();
	const dir = dirs['plane-bridge']!;
	writeFileSync(join(dir, 'probe.mjs'), 'export default 1;\n');
	writeFileSync(join(dir, 'README.md'), '# plane-bridge\n\n![p](probe.mjs)\n');
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain(
		'docs error: plane-bridge: README.md:3: unsupported-image: probe.mjs',
	);
	expect(existsSync(join(cwd, 'public/docs-assets'))).toBe(false);
	expect(existsSync(join(cwd, 'content/docs'))).toBe(false);
});

it('exits 1 for an image path with a query that names a real file, and copies nothing', () => {
	const { env, dirs } = sources();
	const dir = dirs['plane-bridge']!;
	writeFileSync(join(dir, 'shot.png'), 'png-bytes');
	writeFileSync(join(dir, 'shot.png?x.svg'), '<svg onload="1"></svg>');
	writeFileSync(
		join(dir, 'README.md'),
		'# plane-bridge\n\n![a](shot.png)\n\n![b](<shot.png?x.svg>)\n',
	);
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain(
		'docs error: plane-bridge: README.md:5: unsupported-image: shot.png?x.svg',
	);
	expect(existsSync(join(cwd, 'public/docs-assets'))).toBe(false);
	expect(existsSync(join(cwd, 'content/docs'))).toBe(false);
});

/** A `git` that clones a fixed directory (or, with `cloneStderr`, fails to with exit 128) and names a fixed commit; and a TMPDIR to look into afterwards. */
function fakeGit(fixture: Record<string, string>, cloneStderr?: string) {
	const bin = mkdtempSync(join(tmpdir(), 'fetch-docs-bin-'));
	const files = mkdtempSync(join(tmpdir(), 'fetch-docs-files-'));
	const scratch = mkdtempSync(join(tmpdir(), 'fetch-docs-tmp-'));
	made.push(bin, files, scratch);
	for (const [name, body] of Object.entries(fixture)) {
		mkdirSync(dirname(join(files, name)), { recursive: true });
		writeFileSync(join(files, name), body);
	}
	writeFileSync(
		join(bin, 'git'),
		[
			'#!/bin/sh',
			'if [ "$1" = clone ]; then',
			...(cloneStderr === undefined ? [] : [`  printf '%s\\n' '${cloneStderr}' >&2`, '  exit 128']),
			'  for last; do :; done',
			`  cp -R "${files}"/. "$last"`,
			'  exit 0',
			'fi',
			'echo 0123456789abcdef0123456789abcdef01234567',
			'',
		].join('\n'),
		{ mode: 0o755 },
	);
	return { env: { PATH: `${bin}:${process.env.PATH}`, TMPDIR: scratch }, scratch };
}
const allFiles = (body: (file: string) => string) =>
	Object.fromEntries(
		PRODUCTS.flatMap((product) => docsPages(product).map(({ file }) => [file, body(file)])),
	);

it('removes every temporary clone after a run that cloned all products', () => {
	const files = allFiles((file) => `# ${file}\n\nText.\n`);
	// One fixture serves every clone, so its workflow covers the files of all products.
	const workflow = `on:\n  push:\n    paths:\n${Object.keys(files)
		.map((file) => `      - '${file}'\n`)
		.join('')}`;
	const { env, scratch } = fakeGit({ ...files, '.github/workflows/site-docs.yml': workflow });
	const result = run(cwd, env);
	expect(result.stderr).toBe('');
	expect(result.code).toBe(0);
	expect(result.stdout.trim().split('\n')[0]).toBe(
		'docs ok: cc-switch-web pages=2 images=0 ref=0123456',
	);
	expect(readdirSync(scratch)).toEqual([]);
});

it('removes the temporary clone of a product that fails', () => {
	const { env, scratch } = fakeGit(allFiles((file) => `# ${file}\n\n[x](./nope.md)\n`));
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: cc-switch-web: README.md:3: broken-link');
	expect(readdirSync(scratch)).toEqual([]);
});

it('exits 1 with the last line of git when a clone fails, and removes the temporary clone', () => {
	const { env, scratch } = fakeGit({}, 'Cloning into a directory...\nfatal: repository not found');
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr.trim()).toBe(
		'docs error: cc-switch-web: alxwlw/cc-switch-web: fetch-failed: fatal: repository not found',
	);
	expect(existsSync(join(cwd, 'content/docs'))).toBe(false);
	expect(readdirSync(scratch)).toEqual([]);
});

it('exits 1 for a map file the push paths of the product leave out', () => {
	const { env, dirs } = sources();
	const path = join(dirs.keepcanon!, '.github/workflows/site-docs.yml');
	writeFileSync(path, readFileSync(path, 'utf8').replace("      - 'GLOSSARY.md'\n", ''));
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain(
		'docs error: keepcanon: .github/workflows/site-docs.yml: missing-push-path: GLOSSARY.md',
	);
});
