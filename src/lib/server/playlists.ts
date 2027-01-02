import { isTODO, playlistTitle } from '#lib/playlists/playlist.js';
import { readSVX, svxPath } from '#lib/server/svx-file.js';

/** The playlists on show, newest first */
export const publicPlaylists = ['2025', '2024', '2023', '2022'];

/** What the pages listing the playlists show of each, from its index page */
export function loadPlaylists() {
	return Promise.all(
		publicPlaylists.map(async (slug) => {
			const { metadata, page } = await readSVX(svxPath(slug));
			return {
				slug,
				...playlistTitle(metadata.name as string),
				description: metadata.description as string,
				image: metadata.image as string,
				permalink: metadata.permalink as string,
				/** Without one, its description stands in */
				hasIntro: !isTODO(page)
			};
		})
	);
}
