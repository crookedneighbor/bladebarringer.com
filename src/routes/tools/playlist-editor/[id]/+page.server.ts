import { fail } from '@sveltejs/kit';
import { readSVX, writeSVX } from '#lib/server/svx-file.js';
import type { Track } from '#lib/playlists/playlist.js';
import { cardKey, shareCardFor } from '#lib/playlists/share-card.js';
import { pngFromDataURL, saveShareImage, shareImageStatus } from '#lib/server/share-image.js';
import { existingSVX, isTODO, pageFromText, requireDev } from '../editor.server.js';

export const prerender = false;

export async function load({ params }) {
	requireDev();
	const { metadata: playlist, page } = await readSVX(existingSVX(params.id));

	const tracks = await Promise.all(
		(playlist.tracks as string).split('|').map(async (slug) => {
			const { metadata, page } = await readSVX(existingSVX(params.id, slug));
			const track = metadata as Track;
			const card = shareCardFor(track, params.id);
			return {
				slug,
				number: track.number,
				name: track.name,
				artist: track.artist,
				img: track.img,
				hasBlurb: !isTODO(page),
				hasLyrics: track.lines.some((line) => line.words),
				hasSharedLines: track.lines.some((line) => line.words && line.share),
				card,
				shareImage: shareImageStatus(params.id, slug, cardKey(card))
			};
		})
	);

	return {
		og: { title: `Editing ${playlist.name}`, description: '', image: '' },
		playlist: {
			id: params.id,
			name: playlist.name as string,
			description: (playlist.description as string | null) ?? '',
			permalink: playlist.permalink as string
		},
		intro: isTODO(page) ? '' : page.trim(),
		tracks
	};
}

export const actions = {
	async save({ params, request }) {
		requireDev();
		const path = existingSVX(params.id);
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		if (!name) {
			return fail(400, { message: 'The playlist needs a name' });
		}

		const { metadata } = await readSVX(path);
		const intro = String(form.get('intro') ?? '');
		writeSVX(path, pageFromText(intro.trim() ? intro : 'TODO'), {
			...metadata,
			name,
			description: String(form.get('description') ?? '').trim()
		});
		return { saved: true };
	},

	/** Saves one song's share image, drawn by the page from the card it was given */
	async shareImage({ params, request }) {
		requireDev();
		const { metadata: playlist } = await readSVX(existingSVX(params.id));
		const form = await request.formData();
		const slug = String(form.get('slug') ?? '');
		if (!(playlist.tracks as string).split('|').includes(slug)) {
			return fail(400, { message: `${slug} isn't on this playlist` });
		}
		const png = pngFromDataURL(String(form.get('shareImage') ?? ''));
		if (!png) {
			return fail(400, { message: 'Could not read the share image' });
		}

		const { metadata } = await readSVX(existingSVX(params.id, slug));
		const key = cardKey(shareCardFor(metadata as Track, params.id));
		saveShareImage(params.id, slug, png, key);
		return { saved: true };
	}
};
