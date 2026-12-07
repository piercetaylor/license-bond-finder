import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// One self-contained script. React is bundled in, so host pages need nothing else.
export default defineConfig(({ command }) => ({
	plugins: [react()],
	// Library builds keep process.env references; replace them for the browser bundle only.
	define: command === 'build' ? { 'process.env.NODE_ENV': JSON.stringify('production') } : {},
	build: {
		outDir: '../app/static/widget',
		emptyOutDir: true,
		lib: {
			entry: 'src/main.tsx',
			name: 'BondFinderWidget',
			formats: ['iife'],
			fileName: () => 'bond-finder-widget.js'
		}
	},
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['src/test-setup.ts']
	}
}));
