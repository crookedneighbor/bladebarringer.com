import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COVER_PRESETS } from '#lib/playlists/cover.js';
import { coverPath, jpegFromDataURL, savedCoverSettings, withCover } from './cover-image';
import { readSVX, writeSVX } from './svx-file';

const settings = COVER_PRESETS[0].settings;
const cover = { name: '2024 - Songs', artwork: ['/a.jpg'], settings };
const metadata = { name: '2024 - Songs', image: '/playlist-covers/2024.jpg' };

describe('saving a generated cover', () => {
	it('has a file of its own, never the one made by hand', () => {
		expect(coverPath('2024')).toMatch(/2024-generated\.jpg$/);
		expect(() => coverPath('../2024')).toThrow();
	});

	it('takes only whole JPEGs', () => {
		const url = (bytes: number[]) =>
			`data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
		expect(jpegFromDataURL(url([0xff, 0xd8, 0, 0xff, 0xd9]))).toHaveLength(5);
		expect(jpegFromDataURL(url([0xff, 0xd8, 0, 0, 0]))).toBeNull();
		expect(jpegFromDataURL('data:image/png;base64,/9j/2Q==')).toBeNull();
		expect(jpegFromDataURL(undefined)).toBeNull();
	});

	it('remembers the original image, however many times one is made, and goes back to it', () => {
		const once = withCover(metadata, '2024', cover);
		const twice = withCover(once, '2024', { ...cover, name: 'Other' });
		expect(twice.originalImage).toBe(metadata.image);
		expect(twice.image).not.toBe(once.image);
		expect(withCover(twice, '2024', null)).toEqual(metadata);
	});

	it('keeps its settings in the playlist file', async () => {
		const folder = mkdtempSync(join(tmpdir(), 'cover-'));
		try {
			const path = join(folder, 'index.svx');
			writeSVX(path, '\nHello', withCover(metadata, '2024', cover));
			const read = await readSVX(path);
			expect(savedCoverSettings(read.metadata)).toEqual(settings);
			expect(read.metadata.originalImage).toBe(metadata.image);
		} finally {
			rmSync(folder, { recursive: true });
		}
	});
});
