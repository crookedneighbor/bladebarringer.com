import { loadPlaylists } from '#lib/server/playlists.js';

export async function load() {
	return {
		playlists: await loadPlaylists()
	};
}
