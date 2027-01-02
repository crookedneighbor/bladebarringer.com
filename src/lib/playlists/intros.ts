import type { Component } from 'svelte';

/** The playlists' intros, by slug, written in the bodies of their index pages */
export async function loadIntros(
	playlists: { slug: string; hasIntro: boolean }[]
): Promise<Record<string, Component>> {
	return Object.fromEntries(
		await Promise.all(
			playlists
				.filter(({ hasIntro }) => hasIntro)
				.map(async ({ slug }) => {
					const page = await import(`#lib/playlist-data/page-blurbs/${slug}/index.svx`);
					return [slug, page.default];
				})
		)
	);
}
