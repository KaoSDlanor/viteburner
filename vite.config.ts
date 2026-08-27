/* eslint-env node */
import { globSync } from 'glob';
import { resolve } from 'path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const paths = globSync(['./src/**/*.ts', '!./src/**/*.d.ts', './src/**/*.vue']);

export default defineConfig({
	plugins: [vue()],
	resolve: {
		alias: {
			'@': resolve(__dirname, 'src'),
			'/src': resolve(__dirname, 'src'),
		},
	},
	build: {
		lib: {
			entry: paths,
			formats: ['es'],
			fileName: 'main',
		},
		rollupOptions: {
			output: {
				dir: './dist',
				format: 'es',
				entryFileNames: '[name].js',
				preserveModules: true,
				preserveModulesRoot: './src',
				exports: 'named',
			},
		},
		outDir: 'dist',
		minify: false,
	},
	define: {
		'process.env': {},
		window: 'globalThis',
	},
	esbuild: {
		jsx: 'transform',
	},
});
