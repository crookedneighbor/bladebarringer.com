import { isTODO } from '#lib/playlists/playlist.js';
import { readSVX, svxPath } from '#lib/server/svx-file.js';
import { error } from '@sveltejs/kit';
import { existsSync } from 'node:fs';

/** Whether the song has a blurb. Most don't: their page is empty, or still says TODO from the import. */
export async function load({ params }) {
	let path: string;
	try {
		path = svxPath(params.id, params.slug);
	} catch {
		error(404, 'Not Found');
	}
	if (!existsSync(path)) {
		error(404, 'Not Found');
	}
	const { page } = await readSVX(path);
	return { hasBlurb: !isTODO(page) };
}
