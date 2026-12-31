import { describe, expect, it } from 'vitest';
import {
	balance,
	bringOut,
	COVER_PRESETS,
	COVER_SIZE,
	coverKey,
	coverURL,
	coverYear,
	layoutCover,
	parseCoverSettings,
	presetsFor,
	settingsInUse,
	shuffled,
	split,
	type Cover,
	type CoverMeasure,
	type CoverSettings
} from './cover';

const measure: CoverMeasure = (text, size) => text.length * size * 0.6;
const NAME = '2024 - Patterns in Repeat';
const preset = (name: string) => COVER_PRESETS.find((each) => each.name === name)!.settings;
const settings = (changes: Partial<CoverSettings> = {}) => ({
	...preset('Split year'),
	...changes
});
const cover = (changes: Partial<Cover> = {}): Cover => ({
	name: NAME,
	artwork: ['/a.jpg', '/b.jpg'],
	settings: settings(),
	...changes
});

describe("a playlist's year", () => {
	it('is drawn large only when the name starts with one', () => {
		expect(coverYear(NAME)).toBe('2024');
		expect(coverYear('Summer - Songs')).toBe('');
		expect(coverYear('Songs for Uno')).toBe('');
	});

	it('leaves out the presets about it when there is none', () => {
		expect(presetsFor(NAME)).toHaveLength(COVER_PRESETS.length);
		expect(presetsFor('Songs for Uno').map(({ name }) => name)).toEqual([
			'Blend',
			'In repeat',
			'Big title'
		]);
	});
});

describe('the settings in use', () => {
	it('fill the title when there is no year to fill', () => {
		const used = settingsInUse(settings({ overlapDigits: true }), 'Songs for Uno');
		expect(used).toMatchObject({ layout: 'title', grouping: 'all', overlapDigits: false });
	});

	it('leave out a border that would not show against the background', () => {
		const used = settingsInUse(settings({ background: 'navy', border: 'navy' }), NAME);
		expect(used).toMatchObject({ border: 'none', borderWidth: 0 });
	});

	it('give every preset on the site’s own background a border', () => {
		for (const { settings } of COVER_PRESETS) {
			const used = settingsInUse(settings, NAME);
			if (used.background === 'cream') expect(used.border).not.toBe('none');
		}
	});

	it('are as given when they all go together', () => {
		expect(settingsInUse(settings(), NAME)).toEqual(settings());
	});
});

describe('reading settings', () => {
	it('gives back every preset', () => {
		for (const { settings } of COVER_PRESETS) {
			expect(parseCoverSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
		}
	});

	it('turns down anything missing, unknown or out of range', () => {
		expect(parseCoverSettings(undefined)).toBeUndefined();
		expect(parseCoverSettings({ ...settings(), overlap: undefined })).toBeUndefined();
		expect(parseCoverSettings({ ...settings(), layout: 'toString' })).toBeUndefined();
		expect(parseCoverSettings({ ...settings(), contrast: 9999 })).toBeUndefined();
		expect(parseCoverSettings({ ...settings(), amount: NaN })).toBeUndefined();
		expect(parseCoverSettings({ ...settings(), outline: 'yes' })).toBeUndefined();
	});
});

describe("a cover's key and address", () => {
	it('change with anything on the cover', () => {
		expect(coverURL('2024', cover())).toMatch(
			/^\/playlist-covers\/2024-generated\.jpg\?v=[0-9a-f]{8}$/
		);
		for (const other of [
			cover({ name: '2024 - Other' }),
			cover({ artwork: ['/b.jpg', '/a.jpg'] }),
			cover({ settings: settings({ contrast: 120 }) })
		]) {
			expect(coverURL('2024', other)).not.toBe(coverURL('2024', cover()));
		}
	});

	it('stay the same when the settings come in another order', () => {
		const reordered = Object.fromEntries(Object.entries(settings()).reverse()) as CoverSettings;
		expect(coverKey(cover({ settings: reordered }))).toBe(coverKey(cover()));
	});
});

describe('arranging the songs', () => {
	const songs = Array.from({ length: 25 }, (_, index) => index);

	it('shuffles the same way for the same number, and keeps every song', () => {
		expect(shuffled(songs, 0)).toEqual(songs);
		expect(shuffled(songs, 7)).toEqual(shuffled(songs, 7));
		expect(shuffled(songs, 7)).not.toEqual(songs);
		expect(shuffled(songs, 7).toSorted((a, b) => a - b)).toEqual(songs);
	});

	it('splits them evenly, sharing songs when there are too few', () => {
		expect(split(songs, 4).map((group) => group.length)).toEqual([6, 6, 6, 7]);
		expect(split(songs, 4).flat()).toEqual(songs);
		expect(split([1, 2], 4)).toEqual([[1], [1], [2], [2]]);
	});
});

describe('bringing out blended artwork', () => {
	it('stretches flat grey, and leaves transparency alone', () => {
		const pixels = new Uint8ClampedArray([110, 105, 100, 255, 150, 145, 140, 255]);
		bringOut(pixels, { contrast: 100, saturation: 100 });
		expect(pixels[4] - pixels[0]).toBeGreaterThan(40);
		expect(pixels[0] - pixels[2]).toBeGreaterThan(5);
		expect(pixels[3]).toBe(255);
	});

	it('can take the color out', () => {
		const pixels = new Uint8ClampedArray([200, 100, 50, 255, 20, 100, 220, 255]);
		bringOut(pixels, { contrast: 100, saturation: 0 });
		expect(pixels[0]).toBe(pixels[1]);
		expect(pixels[1]).toBe(pixels[2]);
	});
});

describe('the lettering', () => {
	it('breaks the title into even lines', () => {
		const width = (text: string) => text.length;
		expect(balance('Patterns in Repeat', 2, width)).toEqual(['Patterns', 'in Repeat']);
		expect(balance('Repeat', 3, width)).toEqual(['Repeat']);
	});

	it('gives each digit its own place', () => {
		const { filled } = layoutCover(NAME, settings(), measure);
		expect(filled.map(({ text }) => text).join('')).toBe('2024');
		expect(new Set(filled.map(({ x, baseline }) => `${x},${baseline}`)).size).toBe(4);
	});

	it('keeps a narrow digit narrow when the digits overlap', () => {
		const narrow: CoverMeasure = (text, size) => (text === '1' ? 0.3 : 0.7) * size;
		const { filled } = layoutCover('2021 - Songs', settings({ overlapDigits: true }), narrow);
		expect(filled[3].stretch).toBe(filled[0].stretch);
	});

	it('keeps a long title clear of the year', () => {
		const name = '2025 - A Very Long Playlist Name That Goes On and On Until It Runs Out';
		for (const overlapDigits of [true, false]) {
			const { filled, texts } = layoutCover(name, settings({ overlapDigits }), measure);
			expect(texts).toHaveLength(2);
			const bottom = Math.max(...filled.map(({ baseline }) => baseline));
			// capitals and tall letters are about three quarters of the size
			expect(texts[0].baseline - texts[0].size * 0.76).toBeGreaterThan(bottom);
		}
	});

	it.each([
		NAME,
		'Songs for Uno',
		'2025 - A Very Long Playlist Name That Goes On and On Until It Runs Out of Room to Go On In',
		'Supercalifragilisticexpialidociousness'
	])('stays on the cover for %s', (name) => {
		for (const { settings } of COVER_PRESETS) {
			const used = settingsInUse(settings, name);
			const { filled, blocks, texts } = layoutCover(name, used, measure);
			for (const each of [...filled, ...texts]) {
				const right = each.x + measure(each.text, each.size, each.font) * each.stretch;
				expect(right).toBeLessThanOrEqual(COVER_SIZE);
				expect(each.x).toBeGreaterThanOrEqual(0);
				expect(each.baseline - each.size * 0.75).toBeGreaterThanOrEqual(-10);
				expect(each.baseline).toBeLessThanOrEqual(COVER_SIZE);
			}
			for (const block of blocks) expect(block.y).toBeGreaterThanOrEqual(0);
		}
	});
});
