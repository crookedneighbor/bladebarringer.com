import { error, fail } from '@sveltejs/kit';
import { readSVX, writeSVX } from '#lib/server/svx-file.js';
import {
	parseAppleMusicLink,
	tidyLines,
	type LyricLine,
	type Track
} from '#lib/playlists/playlist.js';
import { lookupAppleMusicSong } from '#lib/server/apple-music.js';
import { fetchBandcampPage } from '#lib/server/bandcamp-page.js';
import { cardKey, shareCardFor } from '#lib/playlists/share-card.js';
import {
	pngFromDataURL,
	saveShareImage,
	shareImageStatus,
	shareImageURL
} from '#lib/server/share-image.js';
import { existingSVX, isTODO, pageFromText, requireDev } from '../../editor.server.js';

export const prerender = false;

export async function load({ params }) {
	requireDev();
	const { metadata: playlist } = await readSVX(existingSVX(params.id));
	const slugs = (playlist.tracks as string).split('|');
	const index = slugs.indexOf(params.slug);
	if (index === -1) {
		error(404, 'Not Found');
	}

	const { metadata, page } = await readSVX(existingSVX(params.id, params.slug));
	const track = metadata as Track;

	return {
		og: { title: `Editing ${track.name}`, description: '', image: '' },
		playlist: { id: params.id, name: playlist.name as string, count: slugs.length },
		track: {
			slug: params.slug,
			number: track.number,
			name: track.name,
			artist: track.artist,
			album: track.album,
			buyLink: track.buyLink ?? '',
			bandcampID: track.bandcampID,
			appleMusicLink: track.appleMusicLink ?? '',
			img: track.img,
			permalink: track.permalink,
			explicit: Boolean(track.explicit),
			artistWebsite: track.artistWebsite ?? '',
			lines: track.lines ?? []
		},
		shareImage: {
			url: shareImageURL(params.id, params.slug),
			status: shareImageStatus(params.id, params.slug, cardKey(shareCardFor(track, params.id)))
		},
		blurb: isTODO(page) ? '' : page.trim(),
		previous: slugs[index - 1],
		next: slugs[index + 1]
	};
}

/** Only the fields a lyric line has, from the editor's JSON */
function parseLines(json: string): LyricLine[] | undefined {
	let parsed: unknown;
	try {
		parsed = JSON.parse(json);
	} catch {
		return;
	}
	if (!Array.isArray(parsed)) {
		return;
	}
	return parsed.map((line) => {
		const clean: LyricLine = {};
		if (typeof line?.position === 'number') clean.position = line.position;
		if (typeof line?.words === 'string') clean.words = line.words;
		if (line?.spacer === true) clean.spacer = true;
		if (line?.share === true) clean.share = true;
		return clean;
	});
}

/**
 * The buy link and, for a Bandcamp song page, its track ID for the player. A
 * new link is looked up; the same link keeps the ID it has; no link clears both.
 */
async function buyLinkFields(
	buyLink: string,
	metadata: Record<string, unknown>
): Promise<{ buyLink?: string; bandcampID?: number } | { message: string }> {
	if (!buyLink) {
		return { buyLink: undefined, bandcampID: undefined };
	}
	if (buyLink === metadata.buyLink) {
		return { buyLink, bandcampID: metadata.bandcampID as number | undefined };
	}

	let bandcamp;
	try {
		bandcamp = await fetchBandcampPage(buyLink);
	} catch (error) {
		return { message: `Couldn't open the buy link: ${(error as Error).message}` };
	}
	if (bandcamp.kind === 'album') {
		return {
			message: "That's a Bandcamp album page. Link the song's own page, so the player plays it."
		};
	}
	// a link to another store shows on the page as "Buy this song", with no player
	return { buyLink, bandcampID: bandcamp.kind === 'track' ? bandcamp.id : undefined };
}

/**
 * The song's Apple Music link, checked with Apple Music and tidied (the album
 * page with the song's ?i= ID, which is what the iTunes Search API gives too).
 * The same link stays as it is; no link clears it.
 */
async function appleMusicFields(
	link: string,
	metadata: Record<string, unknown>
): Promise<{ appleMusicLink?: string } | { message: string }> {
	if (!link) {
		return { appleMusicLink: undefined };
	}
	if (link === metadata.appleMusicLink) {
		return { appleMusicLink: link };
	}

	const parsed = parseAppleMusicLink(link);
	if (parsed.kind === 'album') {
		return {
			message:
				"That's an Apple Music album. Copy the song's own link (its ⋯ menu → Share → Copy Link)."
		};
	}
	if (parsed.kind === 'other') {
		return { message: "That isn't a link to a song on Apple Music." };
	}

	let appleMusicLink;
	try {
		appleMusicLink = await lookupAppleMusicSong(parsed.id, parsed.country);
	} catch (error) {
		return { message: `Couldn't check the Apple Music link: ${(error as Error).message}` };
	}
	if (!appleMusicLink) {
		return { message: `Apple Music has no song ${parsed.id}.` };
	}
	return { appleMusicLink };
}

/**
 * The song's fields with these changes. Fields it didn't have go before the
 * lyrics, where the import puts them, so the long list of lines stays last.
 */
function withFieldsBeforeLines(
	metadata: Record<string, unknown>,
	changes: Record<string, unknown>
) {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(metadata)) {
		if (key === 'lines') {
			for (const [newKey, newValue] of Object.entries(changes)) {
				if (!(newKey in metadata) && newKey !== 'artistWebsite') {
					result[newKey] = newValue;
				}
			}
		}
		result[key] = key in changes ? changes[key] : value;
	}
	for (const [key, value] of Object.entries(changes)) {
		if (!(key in result)) {
			result[key] = value;
		}
	}
	return result;
}

export const actions = {
	async default({ params, request }) {
		requireDev();
		const path = existingSVX(params.id, params.slug);
		const form = await request.formData();
		const lines = parseLines(String(form.get('lines') ?? ''));
		if (!lines) {
			return fail(400, { message: 'Could not read the lyrics' });
		}

		const { metadata } = await readSVX(path);
		const buy = await buyLinkFields(String(form.get('buyLink') ?? '').trim(), metadata);
		if ('message' in buy) {
			return fail(400, buy);
		}
		const appleMusic = await appleMusicFields(
			String(form.get('appleMusicLink') ?? '').trim(),
			metadata
		);
		if ('message' in appleMusic) {
			return fail(400, appleMusic);
		}
		const shareImage = form.get('shareImage');
		const png = typeof shareImage === 'string' && shareImage ? pngFromDataURL(shareImage) : null;
		if (shareImage && !png) {
			return fail(400, { message: 'Could not read the share image' });
		}
		const blurb = String(form.get('blurb') ?? '');
		const artistWebsite = String(form.get('artistWebsite') ?? '').trim();
		const saved = withFieldsBeforeLines(metadata, {
			explicit: form.get('explicit') === 'on',
			...buy,
			...appleMusic,
			lines: tidyLines(lines),
			artistWebsite: artistWebsite || undefined
		});
		writeSVX(path, pageFromText(blurb.trim() ? blurb : 'TODO'), saved);
		if (png) {
			// noted with the card the saved song makes, so the picture is only
			// current if the editor drew what was saved
			const key = cardKey(shareCardFor(saved as unknown as Track, params.id));
			saveShareImage(params.id, params.slug, png, key);
		}
		return { saved: true };
	}
};
