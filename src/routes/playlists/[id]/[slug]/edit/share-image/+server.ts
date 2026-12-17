// Saves a song's share image, drawn by the playlist's editor, on the dev server
import { json } from '@sveltejs/kit';
import { requireDev, saveSongImage } from '#lib/server/playlist-editor.js';

export const prerender = false;

export async function POST({ params, request }) {
	requireDev();
	const sent = await request.json().catch(() => ({}));
	const refusal = await saveSongImage(params.id, params.slug, sent.shareImage);
	if (refusal) return json(refusal, { status: 400 });
	return json({ saved: true });
}
