import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Next reads route settings from the source text of the route file, and the file loads the built collection,
// which a test cannot import: the setting is pinned by reading the file.
const route = readFileSync(
	resolve(import.meta.dirname, '../app/(site)/blog/[[...slug]]/page.tsx'),
	'utf8',
);

describe('the blog route', () => {
	it('knows no path but the generated ones', () => {
		expect(route).toMatch(/^export const dynamicParams = false;$/m);
	});
});
