import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { publishedSlugs } from './blog-files';

const made: string[] = [];

async function dirWith(files: Record<string, string>): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'blog-files-'));
	made.push(dir);
	for (const [name, body] of Object.entries(files)) await writeFile(join(dir, name), body);
	return dir;
}

const mdx = (extra = '') =>
	`---\ntitle: T\ndescription: D\ndate: 2026-12-02\n${extra}---\n\nbody\n`;

afterEach(async () => {
	await Promise.all(made.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('publishedSlugs', () => {
	it('lists published posts by file name and skips drafts and other files', async () => {
		const dir = await dirWith({
			'a.mdx': mdx('draft: false\n'),
			'b.mdx': mdx('draft: true\n'),
			'c.mdx': mdx(),
			'm.mdx': mdx(),
			'z.mdx': mdx(),
			'notes.txt': 'x',
			'e.md': mdx(),
		});
		expect(publishedSlugs(dir)).toEqual(['a', 'c', 'm', 'z']);
	});

	it('reads a draft flag of a file with Windows line ends', async () => {
		const dir = await dirWith({ 'w.mdx': mdx('draft: true\n').replaceAll('\n', '\r\n') });
		expect(publishedSlugs(dir)).toEqual([]);
	});

	it('does not take the word draft in the body for the flag', async () => {
		const dir = await dirWith({ 'a.mdx': `${mdx()}draft: true\n` });
		expect(publishedSlugs(dir)).toEqual(['a']);
	});

	it('reads the flag only as a line of its own', async () => {
		const dir = await dirWith({ 'a.mdx': mdx('subtitle: not draft: true\n') });
		expect(publishedSlugs(dir)).toEqual(['a']);
	});

	it('takes a file without frontmatter for a post', async () => {
		const dir = await dirWith({ 'plain.mdx': 'just text\n' });
		expect(publishedSlugs(dir)).toEqual(['plain']);
	});

	it.each(['draft: true # note', 'draft: True', 'draft: TRUE', 'draft: "true"x'])(
		'reads %j as YAML does',
		async (line) => {
			const dir = await dirWith({ 'a.mdx': mdx(`${line}\n`) });
			// `"true"x` is no valid YAML: such a file is not a draft here, the collection refuses it by itself.
			expect(publishedSlugs(dir)).toEqual(line.endsWith('x') ? ['a'] : []);
		},
	);

	it('takes a file with a byte order mark for what its frontmatter says', async () => {
		const dir = await dirWith({
			'd.mdx': `\uFEFF${mdx('draft: true\n')}`,
			'p.mdx': `\uFEFF${mdx()}`,
		});
		expect(publishedSlugs(dir)).toEqual(['p']);
	});

	it('does not read a draft flag that is not a boolean as a draft', async () => {
		const dir = await dirWith({ 'a.mdx': mdx('draft: yes please\n'), 'b.mdx': mdx('draft: 1\n') });
		expect(publishedSlugs(dir)).toEqual(['a', 'b']);
	});

	it('lists a file whose frontmatter does not parse, and does not throw', async () => {
		const dir = await dirWith({ 'bad.mdx': '---\ntitle: [unclosed\n---\n', 'ok.mdx': mdx() });
		expect(publishedSlugs(dir)).toEqual(['bad', 'ok']);
	});

	it('lists only flat .mdx files', async () => {
		const dir = await dirWith({ 'a.mdx': mdx(), 'x.md': mdx(), 'x.mdx.bak': mdx() });
		await mkdir(join(dir, 'sub'));
		await writeFile(join(dir, 'sub', 'y.mdx'), mdx());
		await mkdir(join(dir, 'folder.mdx'));
		expect(publishedSlugs(dir)).toEqual(['a']);
	});

	it('has nothing for an empty directory or a missing one', async () => {
		expect(publishedSlugs(await dirWith({ '.gitkeep': '' }))).toEqual([]);
		const dir = await dirWith({});
		await mkdir(join(dir, 'sub'));
		expect(publishedSlugs(join(dir, 'sub'))).toEqual([]);
		expect(publishedSlugs(join(dir, 'no-such-directory'))).toEqual([]);
	});
});
