import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
	// The components import through the `@/` alias of tsconfig.
	resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
	test: {
		include: ['lib/**/*.test.ts', 'scripts/**/*.test.ts', 'worker/**/*.test.ts'],
	},
});
