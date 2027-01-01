import type { Component } from 'svelte';

export async function load({ data }) {
	// The playlists' intros, written in the bodies of their index pages
	const intros: Record<string, Component> = Object.fromEntries(
		await Promise.all(
			data.playlists
				.filter((playlist) => playlist.hasIntro)
				.map(async ({ slug }) => {
					const page = await import(`#lib/playlist-data/page-blurbs/${slug}/index.svx`);
					return [slug, page.default];
				})
		)
	);

	return { ...data, intros };
}
