// Saving songs' and playlists' share images into static/, and telling whether one's up to
// date. Each picture carries a note of what was on it (a hash of its card's
// key, in a PNG text chunk), so a song whose picture shows something else,
// or an older design, can be told apart without keeping a record anywhere else.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { crc32 } from 'node:zlib';

/** The PNG text chunk's keyword for the note of what's on the picture */
const KEYWORD = 'bladebarringer-card';
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const DATA_URL = 'data:image/png;base64,';

export type ShareImageStatus = 'missing' | 'stale' | 'current';

/** Where a song's picture is saved; ids and slugs are checked, since they come from URLs */
export function shareImagePath(playlistID: string, trackID: string) {
	if (!/^[a-z0-9-]+$/.test(playlistID) || !/^[a-z0-9-]+$/.test(trackID)) {
		throw new Error(`Not a song: ${playlistID}/${trackID}`);
	}
	return resolve('static', 'og-shares', 'playlists', playlistID, `${trackID}.png`);
}

/** The address the site serves a song's picture at */
export function shareImageURL(playlistID: string, trackID: string) {
	return `/og-shares/playlists/${playlistID}/${trackID}.png`;
}

/** Where a playlist's picture is saved, beside the folder of its songs' */
export function playlistImagePath(playlistID: string) {
	if (!/^[a-z0-9-]+$/.test(playlistID)) {
		throw new Error(`Not a playlist: ${playlistID}`);
	}
	return resolve('static', 'og-shares', 'playlists', `${playlistID}.png`);
}

/** The address the site serves a playlist's picture at */
export function playlistImageURL(playlistID: string) {
	return `/og-shares/playlists/${playlistID}.png`;
}

/** A short note of what's on a picture, from its card's key */
export function stampFor(key: string) {
	return createHash('sha256').update(key).digest('hex').slice(0, 16);
}

type Chunk = { type: string; start: number; end: number; data: Buffer };

/** The PNG's chunks, in order, or null if it isn't a PNG */
function chunksOf(png: Buffer): Chunk[] | null {
	if (png.length < SIGNATURE.length || !png.subarray(0, SIGNATURE.length).equals(SIGNATURE)) {
		return null;
	}
	const chunks: Chunk[] = [];
	let offset = SIGNATURE.length;
	while (offset + 12 <= png.length) {
		const length = png.readUInt32BE(offset);
		const type = png.toString('latin1', offset + 4, offset + 8);
		const end = offset + 12 + length;
		if (end > png.length) {
			return null;
		}
		chunks.push({ type, start: offset, end, data: png.subarray(offset + 8, offset + 8 + length) });
		offset = end;
		if (type === 'IEND') {
			break;
		}
	}
	return chunks;
}

function chunk(type: string, data: Buffer) {
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	const typeAndData = Buffer.concat([Buffer.from(type, 'latin1'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(crc32(typeAndData));
	return Buffer.concat([length, typeAndData, crc]);
}

/** The note in a chunk, if it's a note of what's on the picture */
function noteIn({ type, data }: Chunk): string | null {
	const nul = data.indexOf(0);
	if (type !== 'tEXt' || nul === -1 || data.toString('latin1', 0, nul) !== KEYWORD) {
		return null;
	}
	return data.toString('latin1', nul + 1);
}

/** The note of what's on a picture, if it has one */
export function stampOf(png: Buffer): string | null {
	for (const each of chunksOf(png) ?? []) {
		const note = noteIn(each);
		if (note !== null) {
			return note;
		}
	}
	return null;
}

/** The picture with this note of what's on it, in place of any it had, just before its end */
export function withStamp(png: Buffer, stamp: string): Buffer {
	const chunks = chunksOf(png);
	if (!chunks) {
		throw new Error('Not a PNG');
	}
	const parts: Buffer[] = [SIGNATURE];
	for (const each of chunks) {
		if (each.type === 'IEND') {
			parts.push(chunk('tEXt', Buffer.from(`${KEYWORD}\0${stamp}`, 'latin1')));
		}
		if (noteIn(each) === null) {
			parts.push(png.subarray(each.start, each.end));
		}
	}
	return Buffer.concat(parts);
}

/** The picture from a data URL the editor sent, or null if it isn't a PNG */
export function pngFromDataURL(dataURL: string): Buffer | null {
	if (!dataURL.startsWith(DATA_URL)) {
		return null;
	}
	const png = Buffer.from(dataURL.slice(DATA_URL.length), 'base64');
	return chunksOf(png) ? png : null;
}

function saveStamped(path: string, png: Buffer, key: string) {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, withStamp(png, stampFor(key)));
}

function statusOf(path: string, key: string): ShareImageStatus {
	if (!existsSync(path)) {
		return 'missing';
	}
	return stampOf(readFileSync(path)) === stampFor(key) ? 'current' : 'stale';
}

/** Saves a song's picture, noting what's on it */
export function saveShareImage(playlistID: string, trackID: string, png: Buffer, key: string) {
	saveStamped(shareImagePath(playlistID, trackID), png, key);
}

/** Whether a song has a picture, and whether it shows what the song's card would now */
export function shareImageStatus(
	playlistID: string,
	trackID: string,
	key: string
): ShareImageStatus {
	return statusOf(shareImagePath(playlistID, trackID), key);
}

/** Saves a playlist's picture, noting what's on it */
export function savePlaylistImage(playlistID: string, png: Buffer, key: string) {
	saveStamped(playlistImagePath(playlistID), png, key);
}

/** Whether a playlist has a picture, and whether it shows what the playlist's card would now */
export function playlistImageStatus(playlistID: string, key: string): ShareImageStatus {
	return statusOf(playlistImagePath(playlistID), key);
}
