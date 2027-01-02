import type { YearNote } from './home.js';

/** A playlist, as the home page shows it */
export type LayerPlaylist = { year: string; title: string; image: string; permalink: string };

/** A year in the ground under the home page */
export type Layer = { year: string; note: YearNote; playlist?: LayerPlaylist };

/** A layer for each year there's a note for, with its playlist if it has one, newest first */
export function homeLayers(notes: YearNote[], playlists: LayerPlaylist[]): Layer[] {
	return notes
		.map((note) => ({
			year: note.year,
			note,
			playlist: playlists.find(({ year }) => year === note.year)
		}))
		.sort((a, b) => b.year.localeCompare(a.year));
}
