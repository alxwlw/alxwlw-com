import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
		for (const { file } of docsPages(product)) {
			mkdirSync(dirname(join(dir, file)), { recursive: true });
			writeFileSync(join(dir, file), `# ${file}\n\nText.\n`);
		}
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
		'docs ok: stack pages=6 images=0 ref=main local',
		'docs ok: wf-sync pages=1 images=0 ref=main local',
		'docs ok: plane-bridge pages=8 images=0 ref=main local',
	]);
	expect(existsSync(join(cwd, 'content/docs/stack/packages/tsconfig.md'))).toBe(true);
	expect(JSON.parse(readFileSync(join(cwd, 'content/docs/meta.json'), 'utf8'))).toEqual({
		pages: ['cc-switch-web', 'stack', 'wf-sync', 'plane-bridge'],
	});
});

it('prints the first seven characters of the commit of a local clone', () => {
	const { env, dirs } = sources();
	const git = (...args: string[]) =>
		spawnSync(
			'git',
			['-C', dirs.stack!, '-c', 'user.name=t', '-c', 'user.email=t@example.test', ...args],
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
		`docs ok: stack pages=6 images=0 ref=${commit.slice(0, 7)} local\n`,
	);
});

it('exits 1 and names the product, the file, the line and the cause of a broken link', () => {
	const { env, dirs } = sources();
	writeFileSync(join(dirs.stack!, 'README.md'), '# stack\n\n[x](./nope.md)\n');
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: stack: README.md:3: broken-link: ./nope.md');
});

it('exits 1 for a map file that is gone', () => {
	const { env, dirs } = sources();
	rmSync(join(dirs.stack!, 'GLOSSARY.md'));
	const result = run(cwd, env);
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: stack: GLOSSARY.md: missing-file');
});

it('exits 1 and names the variable that points nowhere', () => {
	const { env } = sources();
	const result = run(cwd, { ...env, DOCS_SOURCE_STACK: join(cwd, 'no-such-dir') });
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: stack: DOCS_SOURCE_STACK: source-missing');
});

it('exits 1 for a DOCS_SOURCE_ variable that names no product', () => {
	const { env } = sources();
	const result = run(cwd, { ...env, DOCS_SOURCE_STACKK: join(cwd, 'x') });
	expect(result.code).toBe(1);
	expect(result.stderr).toContain('docs error: DOCS_SOURCE_STACKK: no such product');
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
