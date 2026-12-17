import { describe, expect, it } from 'vitest';
import { crc32 } from 'node:zlib';
import {
	playlistImagePath,
	pngFromDataURL,
	shareImagePath,
	stampFor,
	stampOf,
	withStamp
} from './share-image';

/** A 1×1 PNG */
const PIXEL =
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const png = Buffer.from(PIXEL, 'base64');

/** Each chunk's type, checking its CRC as it goes */
function chunkTypes(file: Buffer) {
	const types: string[] = [];
	let offset = 8;
	while (offset < file.length) {
		const length = file.readUInt32BE(offset);
		const typeAndData = file.subarray(offset + 4, offset + 8 + length);
		expect(file.readUInt32BE(offset + 8 + length)).toBe(crc32(typeAndData));
		types.push(typeAndData.toString('latin1', 0, 4));
		offset += 12 + length;
	}
	return types;
}

describe('noting what a share image shows', () => {
	it('reads back the note it was saved with', () => {
		expect(stampOf(png)).toBeNull();
		expect(stampOf(withStamp(png, 'abc123'))).toBe('abc123');
	});

	it('keeps the PNG whole and valid, with the note before its end', () => {
		expect(chunkTypes(withStamp(png, 'abc123'))).toEqual(['IHDR', 'IDAT', 'tEXt', 'IEND']);
	});

	it('replaces an older note, rather than adding another', () => {
		const twice = withStamp(withStamp(png, 'old'), 'new');
		expect(stampOf(twice)).toBe('new');
		expect(chunkTypes(twice).filter((type) => type === 'tEXt')).toHaveLength(1);
	});

	it('is short, and the same for the same card', () => {
		expect(stampFor('a card')).toBe(stampFor('a card'));
		expect(stampFor('a card')).not.toBe(stampFor('another'));
		expect(stampFor('a card')).toHaveLength(16);
	});
});

describe('share images from the editor', () => {
	it('take a PNG data URL, and nothing else', () => {
		expect(pngFromDataURL(`data:image/png;base64,${PIXEL}`)?.equals(png)).toBe(true);
		expect(pngFromDataURL(`data:image/jpeg;base64,${PIXEL}`)).toBeNull();
		expect(pngFromDataURL('data:image/png;base64,bm90IGEgcG5n')).toBeNull();
	});

	it('only save inside the playlists folder', () => {
		expect(shareImagePath('2025', 'big-fish')).toMatch(
			/static\/og-shares\/playlists\/2025\/big-fish\.png$/
		);
		expect(() => shareImagePath('2025', '../../secrets')).toThrow();
		expect(() => shareImagePath('..', 'x')).toThrow();
		expect(playlistImagePath('2025')).toMatch(/static\/og-shares\/playlists\/2025\.png$/);
		expect(() => playlistImagePath('../2025')).toThrow();
	});
});
