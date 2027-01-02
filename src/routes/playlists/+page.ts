import { loadIntros } from '#lib/playlists/intros.js';

export async function load({ data }) {
	return { ...data, intros: await loadIntros(data.playlists) };
}
