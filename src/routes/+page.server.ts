import { loadPlaylists } from '#lib/server/playlists.js';
import { entrySpan, sortTimeline, timeline } from '#lib/timeline.js';
import { yearNotes } from '#lib/year-notes.js';

export async function load() {
	const playlists = await loadPlaylists();
	const oldest = sortTimeline(timeline).at(-1)!;

	return {
		/** The ground under the home page: a layer for each playlist's year, newest first */
		layers: playlists.map(({ slug, year, title, image, permalink }) => {
			const note = yearNotes[year];
			return {
				year,
				playlist: { slug, title, image, permalink },
				/** Left out until it's written */
				note: note && {
					title: note.title,
					text: note.text,
					logo: timeline.find(({ name }) => name === note.entry)?.logo
				}
			};
		}),
		/** The year the timeline goes back to */
		bedrock: entrySpan(oldest).start.slice(0, 4)
	};
}
