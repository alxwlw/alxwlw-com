import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SOURCE_DIRS = ['app', 'components', 'lib', 'worker'];

function sources(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return sources(path);
		return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : [];
	});
}

const FILES = SOURCE_DIRS.flatMap((dir) => sources(join(ROOT, dir))).map((path) => ({
	path: relative(ROOT, path).split('\\').join('/'),
	text: readFileSync(path, 'utf8'),
}));

function filesMatching(pattern: RegExp): string[] {
	return FILES.filter((file) => pattern.test(file.text))
		.map((file) => file.path)
		.sort();
}

describe('the analytics boundary', () => {
	it('reads the sources it checks', () => {
		expect(filesMatching(/from 'react'/).length).toBeGreaterThan(5);
		expect(FILES.some((file) => file.path === 'worker/index.ts')).toBe(true);
	});

	it('imports posthog-js in one module only', () => {
		expect(filesMatching(/['"]posthog-js(?:\/[^'"]*)?['"]/)).toEqual(['lib/analytics.ts']);
	});

	it('reads the key in one module only', () => {
		expect(filesMatching(/NEXT_PUBLIC_POSTHOG_KEY/)).toEqual(['lib/analytics.ts']);
	});

	it('mounts the analytics in the root layout, inside the body', () => {
		const layout = readFileSync(join(ROOT, 'app/layout.tsx'), 'utf8');
		expect(layout).toMatch(/<body[^>]*>[^]*<Analytics \/>[^]*<\/body>/);
		expect(layout).toMatch(/<\/RootProvider>\s*<Analytics \/>\s*<\/body>/);
	});
});
