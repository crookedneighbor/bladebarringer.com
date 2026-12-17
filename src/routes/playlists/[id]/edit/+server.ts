// For editing a playlist on its page, on the dev server: what the editor starts from, and saving
import { json } from '@sveltejs/kit';
import {
	playlistForEditing,
	requireDev,
	savePlaylist,
	type PlaylistSave
} from '#lib/server/playlist-editor.js';

export const prerender = false;

export async function GET({ params }) {
	requireDev();
	return json(await playlistForEditing(params.id));
}

/** Writes the playlist's name, description and intro into its index.svx */
export async function POST({ params, request }) {
	requireDev();
	let sent: PlaylistSave;
	try {
		sent = await request.json();
	} catch {
		return json({ message: 'Couldn’t read what was sent' }, { status: 400 });
	}
	const refusal = await savePlaylist(params.id, sent);
	if (refusal) return json(refusal, { status: 400 });
	return json({ saved: true });
}
