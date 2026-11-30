import { defineConfig } from 'rolldown';

export default defineConfig({
	input: {
		index: './src/index.ts',
		constants: './src/constants.ts',
		types: './src/types.ts',
	},
	external: ['powerscore', 'zod/mini'],
	platform: 'neutral',
	output: {
		dir: './dist',
		format: 'esm',
		sourcemap: true,
		minify: 'dce-only',
		cleanDir: true,
	},
});
