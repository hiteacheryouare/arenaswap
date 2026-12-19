import { defineConfig } from 'rolldown';

export default defineConfig({
	input: './src/index.ts',
	platform: 'neutral',
	output: {
		dir: './dist',
		format: 'esm',
		sourcemap: true,
		minify: 'dce-only',
		cleanDir: true,
	},
});
