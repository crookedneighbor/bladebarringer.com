// Saving playlists' generated covers into static/, beside any made by hand,
// which are never written over.

import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
	coverURL,
	parseCoverSettings,
	type Cover,
	type CoverSettings
} from '#lib/playlists/cover.js';

const DATA_URL = 'data:image/jpeg;base64,';

/** Where a playlist's generated cover is saved; the id is checked, since it comes from a URL */
export function coverPath(playlistID: string) {
	if (!/^[a-z0-9-]+$/.test(playlistID)) {
		throw new Error(`Not a playlist: ${playlistID}`);
	}
	return resolve('static', 'playlist-covers', `${playlistID}-generated.jpg`);
}

/** The picture from a data URL the editor sent, or null if it isn't a JPEG */
export function jpegFromDataURL(dataURL: unknown): Buffer | null {
	if (typeof dataURL !== 'string' || !dataURL.startsWith(DATA_URL)) {
		return null;
	}
	const jpeg = Buffer.from(dataURL.slice(DATA_URL.length), 'base64');
	const whole =
		jpeg.length > 4 &&
		jpeg.readUInt16BE(0) === 0xffd8 &&
		jpeg.readUInt16BE(jpeg.length - 2) === 0xffd9;
	return whole ? jpeg : null;
}

export function saveCover(playlistID: string, jpeg: Buffer) {
	const path = coverPath(playlistID);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, jpeg);
}

export function removeCover(playlistID: string) {
	rmSync(coverPath(playlistID), { force: true });
}

export function hasGeneratedCover(playlistID: string) {
	return existsSync(coverPath(playlistID));
}

/** Whether the site has the image at an address like /playlist-covers/2024.jpg */
export function hasStaticImage(url: string) {
	const root = resolve('static');
	const path = resolve(root, `.${url.split('?')[0]}`);
	return path.startsWith(`${root}/`) && existsSync(path);
}

/** The playlist's cover that isn't generated: its image, or what that was before one was */
export function originalImage(metadata: Record<string, unknown>) {
	return String((metadata.cover ? metadata.originalImage : metadata.image) ?? '');
}

/** The playlist's metadata with a generated cover for its image, or back to the image it had */
export function withCover(
	metadata: Record<string, unknown>,
	playlistID: string,
	cover: Cover | null
): Record<string, unknown> {
	const original = originalImage(metadata);
	if (!cover) {
		return { ...metadata, image: original, cover: undefined, originalImage: undefined };
	}
	return {
		...metadata,
		image: coverURL(playlistID, cover),
		cover: cover.settings,
		originalImage: original
	};
}

/** The settings a playlist's cover was generated with, if it was */
export function savedCoverSettings(metadata: Record<string, unknown>): CoverSettings | undefined {
	return parseCoverSettings(metadata.cover);
}
