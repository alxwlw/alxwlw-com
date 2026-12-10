import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

it('configures the worker whole, so that a stray key does not pass', () => {
	expect(JSON.parse(readFileSync('wrangler.json', 'utf8'))).toEqual({
		$schema: './node_modules/wrangler/config-schema.json',
		name: 'alxwlw-com',
		main: 'worker/index.ts',
		compatibility_date: '2026-12-01',
		workers_dev: false,
		preview_urls: false,
		routes: [{ pattern: 'alxwlw.com', custom_domain: true }],
		assets: {
			directory: './out',
			binding: 'ASSETS',
			not_found_handling: '404-page',
			run_worker_first: ['/ingest/*'],
		},
	});
});

it('caches the hashed files of the build for good and leaves the rest to the default', () => {
	expect(readFileSync('public/_headers', 'utf8')).toBe(
		'/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n',
	);
});
