import { games } from '#lib/games.js';
import { inlineMarkdown, markdown, plainMarkdown } from '#lib/markdown.js';
import { loadPlaylists } from '#lib/server/playlists.js';
import { contributions, timeline, toMonth } from '#lib/timeline.js';

export async function load() {
	const playlists = await loadPlaylists();

	return {
		/** The ones for a year */
		playlists: playlists
			.filter(({ year }) => /^\d{4}$/.test(year))
			.map(({ year, title, image, permalink }) => ({ year, title, image, permalink })),
		// The top of the timeline. Worked out once when the page is built, so the page and the
		// browser agree on it.
		now: toMonth(new Date()),
		/** Each card's summary, from its Markdown, by the card's name */
		summaries: Object.fromEntries(
			timeline.map((entry) => [entry.name, entry.summary && markdown(entry.summary)])
		),
		/**
		 * Each contribution's summary, by its name: as HTML for its popover, and as plain text for
		 * a screen reader, as it's read out as part of a link
		 */
		contributionSummaries: Object.fromEntries(
			contributions.map(({ name, summary }) => [
				name,
				{ html: inlineMarkdown(summary), text: plainMarkdown(summary) }
			])
		),
		/** Each jam game's blurb, from its Markdown, by the game's name, for its popover */
		gameBlurbs: Object.fromEntries(games.map(({ name, blurb }) => [name, inlineMarkdown(blurb)])),
		og: {
			title: 'Timeline | BladeBarringer.com',
			image: '/og-shares/default-share.png',
			description: 'Where I’ve worked, and what I’ve made outside of work along the way'
		}
	};
}
