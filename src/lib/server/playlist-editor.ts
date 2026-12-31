// Editing a playlist and its songs right on their pages, on the dev server: what the editor
// needs to know about them, and saving what's typed back into their .svx files.
import { error } from '@sveltejs/kit';
import { existsSync } from 'node:fs';
import { readSVX, svxPath, writeSVX } from '#lib/server/svx-file.js';
import {
	parseAppleMusicLink,
	tidyLines,
	type LyricLine,
	type Track
} from '#lib/playlists/playlist.js';
import {
	cardKey,
	playlistCardFor,
	playlistCardKey,
	shareCardFor
} from '#lib/playlists/share-card.js';
import { coverURL, parseCoverSettings, type Cover } from '#lib/playlists/cover.js';
import {
	hasGeneratedCover,
	hasStaticImage,
	jpegFromDataURL,
	originalImage,
	removeCover,
	savedCoverSettings,
	saveCover,
	withCover
} from '#lib/server/cover-image.js';
import { lookupAppleMusicSong } from '#lib/server/apple-music.js';
import { fetchBandcampPage } from '#lib/server/bandcamp-page.js';
import {
	playlistImageStatus,
	playlistImageURL,
	pngFromDataURL,
	savePlaylistImage,
	saveShareImage,
	shareImageStatus,
	shareImageURL
} from '#lib/server/share-image.js';

/**
 * The editor writes to the files in the repo, so it only runs on the dev
 * server; the site's build never includes it
 */
export function requireDev() {
	if (!import.meta.env.DEV) {
		error(404, 'Not Found');
	}
}

/** The path to a playlist's page, or a 404 for one that doesn't exist */
export function existingSVX(playlistID: string, name?: string) {
	let path: string;
	try {
		path = svxPath(playlistID, name);
	} catch {
		error(404, 'Not Found');
	}
	if (!existsSync(path)) {
		error(404, 'Not Found');
	}
	return path;
}

/** A page's markdown as it's written to the file: after a blank line */
export function pageFromText(text: string) {
	return `\n${text.replace(/\r\n/g, '\n').trim()}`;
}

/** Whether a page still has its placeholder text from the import */
export function isTODO(page: string) {
	return !page.trim() || page.trim() === 'TODO';
}

/** Why a save was turned down */
export type Refusal = { message: string };

/** A picture sent as a PNG data URL, if one was sent; a refusal if it can't be read */
function sentImage(dataURL: unknown): Buffer | null | Refusal {
	if (typeof dataURL !== 'string' || !dataURL) return null;
	return pngFromDataURL(dataURL) ?? { message: 'Could not read the share image' };
}

function isRefusal(value: unknown): value is Refusal {
	return typeof value === 'object' && value !== null && 'message' in value;
}

function trackSlugs(playlist: Record<string, unknown>) {
	return (playlist.tracks as string).split('|');
}

// --- The playlist ---

/** What goes on the playlist's picture, from its file's metadata and its songs' covers */
async function playlistCard(id: string, playlist: Record<string, unknown>) {
	const tracks = await Promise.all(
		trackSlugs(playlist).map(
			async (slug) => (await readSVX(existingSVX(id, slug))).metadata as Track
		)
	);
	return playlistCardFor(
		{ slug: id, name: playlist.name as string, image: playlist.image as string },
		tracks
	);
}

/** The playlist as its editor starts from, and how far along each of its songs is */
export async function playlistForEditing(id: string) {
	const { metadata: playlist, page } = await readSVX(existingSVX(id));

	const tracks = await Promise.all(
		trackSlugs(playlist).map(async (slug) => {
			const { metadata, page } = await readSVX(existingSVX(id, slug));
			const track = metadata as Track;
			const card = shareCardFor(track, id);
			return {
				slug,
				number: track.number,
				name: track.name,
				artist: track.artist,
				img: track.img,
				hasBlurb: !isTODO(page),
				hasLyrics: track.lines.some((line) => line.words),
				hasSharedLines: track.lines.some((line) => line.words && line.share),
				hasAppleMusic: Boolean(track.appleMusicLink),
				card,
				shareImage: shareImageStatus(id, slug, cardKey(card))
			};
		})
	);
	tracks.sort((a, b) => a.number - b.number);

	const card = playlistCardFor(
		{ slug: id, name: playlist.name as string, image: playlist.image as string },
		tracks
	);

	return {
		name: playlist.name as string,
		description: (playlist.description as string | null) ?? '',
		intro: isTODO(page) ? '' : page.trim(),
		tracks,
		card,
		cover: {
			settings: savedCoverSettings(playlist),
			/** The address of the one that's saved, if it is */
			url: hasGeneratedCover(id) ? (playlist.image as string) : undefined
		},
		original: {
			image: originalImage(playlist),
			exists: hasStaticImage(originalImage(playlist))
		},
		shareImage: {
			url: playlistImageURL(id),
			status: playlistImageStatus(id, playlistCardKey(card))
		}
	};
}

export type PlaylistForEditing = Awaited<ReturnType<typeof playlistForEditing>>;

/** What the playlist's editor sends to save */
export type PlaylistSave = {
	name: string;
	description: string;
	intro: string;
	/** The generated cover's settings, or null for the playlist's original image */
	cover?: unknown;
	/** The cover drawn for what's saved, as a JPEG data URL, when the saved one's out of date */
	coverImage?: string;
	/** The share image drawn for what's saved, as a PNG data URL, when the saved one's out of date */
	shareImage?: string;
};

export async function savePlaylist(id: string, sent: PlaylistSave): Promise<Refusal | undefined> {
	const path = existingSVX(id);
	const name = String(sent.name ?? '').trim();
	if (!name) {
		return { message: 'The playlist needs a name' };
	}
	const png = sentImage(sent.shareImage);
	if (isRefusal(png)) return png;

	const { metadata } = await readSVX(path);
	const intro = String(sent.intro ?? '');
	let saved: Record<string, unknown> = {
		...metadata,
		name,
		description: String(sent.description ?? '').trim()
	};

	let jpeg: Buffer | null = null;
	if (sent.cover) {
		const settings = parseCoverSettings(sent.cover);
		if (!settings) {
			return { message: 'Could not read the cover’s settings' };
		}
		const { covers: artwork } = await playlistCard(id, saved);
		const cover: Cover = { name, artwork, settings };
		jpeg = jpegFromDataURL(sent.coverImage);
		// only without a picture when the saved one already shows this
		const current = metadata.image === coverURL(id, cover) && hasGeneratedCover(id);
		if (!jpeg && !current) {
			return { message: 'Could not read the cover' };
		}
		saved = withCover(saved, id, cover);
	} else if (sent.cover === null && metadata.cover) {
		saved = withCover(saved, id, null);
	}

	if (jpeg) {
		saveCover(id, jpeg);
	}
	writeSVX(path, pageFromText(intro.trim() ? intro : 'TODO'), saved);
	if (metadata.cover && !saved.cover) {
		removeCover(id);
	}
	if (png) {
		// noted with the card the saved playlist makes, so the picture is only
		// current if the editor drew what was saved
		savePlaylistImage(id, png, playlistCardKey(await playlistCard(id, saved)));
	}
}

/** Saves one song's share image, drawn by the editor from the card it was given */
export async function saveSongImage(
	id: string,
	slug: string,
	dataURL: unknown
): Promise<Refusal | undefined> {
	const { metadata: playlist } = await readSVX(existingSVX(id));
	if (!trackSlugs(playlist).includes(slug)) {
		return { message: `${slug} isn't on this playlist` };
	}
	const png = sentImage(dataURL);
	if (isRefusal(png)) return png;
	if (!png) return { message: 'Could not read the share image' };

	const { metadata } = await readSVX(existingSVX(id, slug));
	saveShareImage(id, slug, png, cardKey(shareCardFor(metadata as Track, id)));
}

// --- A song ---

/** A song as its editor starts from */
export async function songForEditing(id: string, slug: string) {
	const { metadata: playlist } = await readSVX(existingSVX(id));
	if (!trackSlugs(playlist).includes(slug)) {
		error(404, 'Not Found');
	}

	const { metadata, page } = await readSVX(existingSVX(id, slug));
	const track = metadata as Track;

	return {
		track: {
			slug,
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
			url: shareImageURL(id, slug),
			status: shareImageStatus(id, slug, cardKey(shareCardFor(track, id)))
		},
		blurb: isTODO(page) ? '' : page.trim()
	};
}

export type SongForEditing = Awaited<ReturnType<typeof songForEditing>>;

/** What a song's editor sends to save */
export type SongSave = {
	blurb: string;
	lines: LyricLine[];
	artistWebsite: string;
	buyLink: string;
	appleMusicLink: string;
	explicit: boolean;
	/** The share image drawn for what's saved, as a PNG data URL, when the saved one's out of date */
	shareImage?: string;
};

/** Only the fields a lyric line has, from what the editor sent */
function parseLines(sent: unknown): LyricLine[] | undefined {
	if (!Array.isArray(sent)) {
		return;
	}
	return sent.map((line) => {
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
): Promise<{ buyLink?: string; bandcampID?: number } | Refusal> {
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
): Promise<{ appleMusicLink?: string } | Refusal> {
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
export function withFieldsBeforeLines(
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

/** Saves a song, giving back what it saved the links as (they're looked up and tidied) */
export async function saveSong(
	id: string,
	slug: string,
	sent: SongSave
): Promise<Refusal | { buyLink: string; appleMusicLink: string; bandcampID?: number }> {
	const path = existingSVX(id, slug);
	const lines = parseLines(sent.lines);
	if (!lines) {
		return { message: 'Could not read the lyrics' };
	}

	const { metadata } = await readSVX(path);
	const buy = await buyLinkFields(String(sent.buyLink ?? '').trim(), metadata);
	if (isRefusal(buy)) return buy;
	const appleMusic = await appleMusicFields(String(sent.appleMusicLink ?? '').trim(), metadata);
	if (isRefusal(appleMusic)) return appleMusic;
	const png = sentImage(sent.shareImage);
	if (isRefusal(png)) return png;

	const blurb = String(sent.blurb ?? '');
	const artistWebsite = String(sent.artistWebsite ?? '').trim();
	const saved = withFieldsBeforeLines(metadata, {
		explicit: sent.explicit === true,
		...buy,
		...appleMusic,
		lines: tidyLines(lines),
		artistWebsite: artistWebsite || undefined
	});
	writeSVX(path, pageFromText(blurb.trim() ? blurb : 'TODO'), saved);
	if (png) {
		// noted with the card the saved song makes, so the picture is only
		// current if the editor drew what was saved
		const key = cardKey(shareCardFor(saved as unknown as Track, id));
		saveShareImage(id, slug, png, key);
	}
	return {
		buyLink: buy.buyLink ?? '',
		appleMusicLink: appleMusic.appleMusicLink ?? '',
		bandcampID: buy.bandcampID
	};
}
