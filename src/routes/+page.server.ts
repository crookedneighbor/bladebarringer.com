import { homeHeading, homeIntro } from '#lib/home-markdown.js';
import { home } from '#lib/home.js';
import { loadPlaylists } from '#lib/server/playlists.js';

export async function load() {
	const playlists = await loadPlaylists();

	return {
		/** From their Markdown */
		heading: homeHeading(home.heading),
		intro: homeIntro(home.intro),
		/** Newest first */
		playlists: playlists.map(({ slug, year, title, image, permalink }) => ({
			slug,
			year,
			title,
			image,
			permalink
		}))
	};
}
