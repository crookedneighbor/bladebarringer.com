import { homeHeading, homeIntro } from '#lib/home-markdown.js';
import { home } from '#lib/home.js';
import { loadPlaylists } from '#lib/server/playlists.js';
import { entrySpan, sortTimeline, timeline } from '#lib/timeline.js';

export async function load() {
	const playlists = await loadPlaylists();
	const oldest = sortTimeline(timeline).at(-1)!;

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
		})),
		/** The year the timeline goes back to */
		bedrock: entrySpan(oldest).start.slice(0, 4)
	};
}
