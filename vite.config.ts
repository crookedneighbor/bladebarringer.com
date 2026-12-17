import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import adapter from '@sveltejs/adapter-static';
import { mdsvex } from 'mdsvex';

export default defineConfig(({ mode }) => ({
	plugins: [
		tailwindcss(),
		mdsvex({ extensions: ['.svx'], smart_punctuation: true }),
		sveltekit({
			preprocess: [vitePreprocess()],
			extensions: ['.svelte', '.svx'],
			adapter: adapter({
				fallback: '404.html'
			})
		})
	],
	// Since Vite 6, setting resolve.conditions replaces the defaults, so only
	// override them for tests (where components need their browser builds)
	...(mode === 'test' && { resolve: { conditions: ['browser'] } }),

	test: {
		environment: 'jsdom',
		// reuse one jsdom per worker while keeping each test file isolated
		pool: 'vmThreads',
		setupFiles: ['./vitest-setup-canvas.ts', './vitest-setup.ts'],
		include: ['src/**/*.test.{js,ts}', 'src/**/*.test.svelte.{js,ts}'],
		restoreMocks: true,
		globals: true
	}
}));
