import { readdirSync } from 'node:fs';
import { readSVX, svxPath } from '#lib/server/svx-file.js';
import { requireDev } from './playlist-editor/editor.server.js';

export const prerender = false;

/** The dev tools, with the playlist editor's playlists, public or not */
export async function load() {
	requireDev();
	const playlists = await Promise.all(
		readdirSync('src/lib/playlist-data/page-blurbs', { withFileTypes: true })
			.filter((entry) => entry.isDirectory())
			.map(async ({ name: id }) => {
				const { metadata } = await readSVX(svxPath(id));
				return { id, name: String(metadata.name ?? id) };
			})
	);

	return {
		og: { title: 'Tools', description: '', image: '' },
		playlists: playlists.sort((a, b) => b.id.localeCompare(a.id))
	};
}
