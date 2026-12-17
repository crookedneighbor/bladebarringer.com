// For editing a song on its page, on the dev server: what the editor starts from, and saving
import { json } from '@sveltejs/kit';
import {
	requireDev,
	saveSong,
	songForEditing,
	type SongSave
} from '#lib/server/playlist-editor.js';

export const prerender = false;

export async function GET({ params }) {
	requireDev();
	return json(await songForEditing(params.id, params.slug));
}

/** Writes the song's blurb, lines and details into its .svx */
export async function POST({ params, request }) {
	requireDev();
	let sent: SongSave;
	try {
		sent = await request.json();
	} catch {
		return json({ message: 'Couldn’t read what was sent' }, { status: 400 });
	}
	const result = await saveSong(params.id, params.slug, sent);
	if ('message' in result) return json(result, { status: 400 });
	return json(result);
}
