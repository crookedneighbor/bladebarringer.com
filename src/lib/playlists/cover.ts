// Playlist covers made from the artwork of the playlist's songs and its name.
// How one looks is a handful of settings, saved with the playlist, so it can be
// adjusted or made again later; the presets are settings to start from. Laid out
// here without the DOM, so it can be tested; cover-drawing.ts draws it.

import { playlistTitle } from './playlist';
import { ellipsize, wrapText } from './share-card';

/**
 * Bumped when the drawing changes, so every generated cover counts as out of
 * date and is made again
 */
export const COVER_VERSION = 1;

/** Covers are square, laid out in units of this size and saved larger */
export const COVER_SIZE = 1000;
export const COVER_SAVED_SIZE = 1500;

/** Each setting's choices, by what they're called in the editor */
export const COVER_CHOICES = {
	layout: {
		blocks: 'Title on blocks',
		year: 'Inside the year',
		years: 'Year in repeat',
		title: 'Inside the title',
		grid: 'Title in a grid',
		strip: 'Title on a strip',
		over: 'Title over the artwork'
	},
	overlap: {
		stacked: 'Stacked',
		turned: 'Turned',
		shifted: 'Shifted',
		shrinking: 'Shrinking',
		woven: 'Woven',
		grid: 'Side by side, in a grid',
		strips: 'Side by side, in strips'
	},
	direction: { down: 'Down', across: 'Across' },
	pattern: { none: 'None', mirrored: 'Mirrored', tiled: 'Tiled' },
	grouping: { all: 'All together', digits: 'Split between digits', inks: 'Three inks' },
	background: { cream: 'Cream', navy: 'Navy', mint: 'Mint', teal: 'Teal', white: 'White' },
	tint: { none: 'None', teal: 'Navy and teal', mint: 'Navy and mint', gray: 'Black and white' },
	border: {
		none: 'None',
		navy: 'Navy',
		teal: 'Teal',
		mint: 'Mint',
		cream: 'Cream',
		charcoal: 'Charcoal',
		white: 'White'
	},
	place: { top: 'Top', middle: 'Middle', bottom: 'Bottom' },
	lettering: { site: 'The site’s', drawn: 'The 2024 cover’s' }
} as const;

type Choices = typeof COVER_CHOICES;

export type CoverSettings = { [Name in keyof Choices]: keyof Choices[Name] } & {
	/** How far each cover is turned, shifted or shrunk from the last, or how strong the weave is */
	amount: number;
	/** How many rows a grid has; 0 picks what keeps the artwork closest to square */
	rows: number;
	/** The space between artwork that's side by side, in the cover's units */
	gap: number;
	/** The number of the song shown larger, beside a title in a grid; 0 for none */
	feature: number;
	/** How much of the cover's height a title in a grid or on a strip has, out of 100 */
	titleHeight: number;
	/** How large a title over the artwork is, out of the largest that fits */
	titleSize: number;
	/** How far the artwork fades into the background, out of 100 */
	fade: number;
	/** Whether the year's digits overlap each other */
	overlapDigits: boolean;
	/** Whether filled lettering has a line around it */
	outline: boolean;
	/** How thick the border is, in the cover's units */
	borderWidth: number;
	/** Around 100, which is picked to suit the artwork */
	contrast: number;
	saturation: number;
	/** Which order the songs go in: 0 is the playlist's */
	shuffle: number;
};

/** The number settings, and how far each goes */
export const COVER_RANGES = {
	amount: { min: 0, max: 100 },
	rows: { min: 0, max: 10 },
	gap: { min: 0, max: 40 },
	feature: { min: 0, max: 9999 },
	titleHeight: { min: 12, max: 50 },
	titleSize: { min: 30, max: 100 },
	fade: { min: 0, max: 90 },
	borderWidth: { min: 6, max: 80 },
	contrast: { min: 40, max: 200 },
	saturation: { min: 0, max: 200 },
	shuffle: { min: 0, max: 9999 }
} as const;

const PLAIN: CoverSettings = {
	layout: 'blocks',
	overlap: 'stacked',
	pattern: 'none',
	grouping: 'all',
	background: 'navy',
	border: 'none',
	borderWidth: 20,
	direction: 'down',
	tint: 'none',
	place: 'bottom',
	lettering: 'site',
	rows: 0,
	gap: 0,
	feature: 0,
	titleHeight: 18,
	titleSize: 100,
	fade: 0,
	amount: 50,
	overlapDigits: false,
	outline: false,
	contrast: 100,
	saturation: 100,
	shuffle: 0
};

/** The site's own background, so these have a border to stand out from it */
const CREAM: CoverSettings = { ...PLAIN, background: 'cream', border: 'navy' };

export const COVER_PRESETS: { name: string; settings: CoverSettings }[] = [
	{ name: 'Blend', settings: PLAIN },
	{ name: 'In repeat', settings: { ...PLAIN, pattern: 'tiled' } },
	{ name: 'Big year', settings: { ...CREAM, layout: 'year' } },
	{
		name: 'Split year',
		settings: { ...CREAM, layout: 'year', grouping: 'digits' }
	},
	{
		name: 'Woven year',
		settings: {
			...CREAM,
			layout: 'year',
			overlap: 'woven',
			outline: true
		}
	},
	{ name: 'Big title', settings: { ...CREAM, layout: 'title' } },
	{
		name: 'Grid',
		settings: { ...PLAIN, layout: 'grid', place: 'middle', titleHeight: 33, feature: 1 }
	},
	{
		name: 'Strips',
		settings: {
			...PLAIN,
			layout: 'strip',
			overlap: 'strips',
			background: 'white',
			border: 'charcoal',
			borderWidth: 64,
			lettering: 'drawn'
		}
	},
	{
		name: 'Site colors',
		settings: { ...PLAIN, layout: 'over', overlap: 'grid', tint: 'teal', fade: 35 }
	}
];

/** How far each overlap goes when it's first picked */
export const COVER_AMOUNTS: Record<CoverSettings['overlap'], number> = {
	stacked: 50,
	turned: 100,
	shifted: 60,
	shrinking: 85,
	woven: 50,
	grid: 50,
	strips: 50
};

/** What else changes when a layout's first picked, for it to start out looking right */
export const COVER_LAYOUT_STARTS: Partial<Record<CoverSettings['layout'], Partial<CoverSettings>>> =
	{
		grid: { titleHeight: 33, place: 'middle' },
		strip: { titleHeight: 18, place: 'bottom' },
		// so the title can be read
		over: { fade: 35, place: 'bottom' }
	};

/** The year to draw large, if the playlist's name starts with one */
export function coverYear(name: string) {
	const { year } = playlistTitle(name.trim());
	return /^\d{4}$/.test(year) ? year : '';
}

/** Which presets suit a playlist: the ones about its year need it to have one */
export function presetsFor(name: string) {
	return COVER_PRESETS.filter(
		({ settings }) => coverYear(name) || !['year', 'years'].includes(settings.layout)
	);
}

/** The layouts whose lettering is filled with artwork, rather than drawn over or beside it */
const FILLED: CoverSettings['layout'][] = ['year', 'years', 'title'];

/** Whether artwork is put side by side, each song's as it is, rather than blended */
export function sideBySide({ layout, overlap }: CoverSettings) {
	return layout === 'grid' || overlap === 'grid' || overlap === 'strips';
}

/** Which settings make a difference, given the others */
export function settingsThatCount(settings: CoverSettings): Record<keyof CoverSettings, boolean> {
	const { layout, overlap, border } = settings;
	// a title in a grid has its artwork around it, always in a grid
	const free = layout !== 'grid';
	return {
		layout: true,
		background: true,
		border: true,
		borderWidth: border !== 'none',
		contrast: true,
		saturation: settings.tint === 'none',
		tint: true,
		shuffle: true,
		overlap: free,
		pattern: free,
		grouping: free && (layout === 'year' || !sideBySide(settings)),
		amount: free && ['turned', 'shifted', 'shrinking', 'woven'].includes(overlap),
		direction: free && overlap === 'strips',
		rows: !free || overlap === 'grid',
		gap: sideBySide(settings),
		fade: !FILLED.includes(layout),
		place: ['grid', 'strip', 'over'].includes(layout),
		feature: layout === 'grid',
		titleHeight: layout === 'grid' || layout === 'strip',
		titleSize: layout === 'over',
		lettering: layout === 'strip',
		overlapDigits: layout === 'year',
		outline: FILLED.includes(layout)
	};
}

/**
 * The settings as they're drawn for a playlist: the ones that don't go with its
 * name or with each other give way, without being forgotten
 */
export function settingsInUse(settings: CoverSettings, name: string): CoverSettings {
	const used = { ...settings };
	if (!coverYear(name) && (used.layout === 'year' || used.layout === 'years')) {
		used.layout = 'title';
	}
	// one the same color as the background wouldn't show
	if (used.border === used.background) used.border = 'none';
	// a strip is along an edge
	if (used.layout === 'strip' && used.place === 'middle') used.place = 'bottom';
	if (used.grouping === 'digits' && used.layout !== 'year') used.grouping = 'all';
	if (used.grouping === 'inks' && sideBySide(used)) used.grouping = 'all';

	const counts = settingsThatCount(used);
	const plain = Object.entries(PLAIN).filter(([key]) => !counts[key as keyof CoverSettings]);
	return { ...used, ...Object.fromEntries(plain) };
}

/**
 * Settings from a file or the editor, or undefined if any isn't one of its
 * choices. Ones added since they were saved are left at what they did before.
 */
export function parseCoverSettings(value: unknown): CoverSettings | undefined {
	if (typeof value !== 'object' || value === null || !('layout' in value)) return undefined;
	const given: Record<string, unknown> = { ...PLAIN, ...value };
	const settings: Record<string, unknown> = {};
	for (const [name, choices] of Object.entries(COVER_CHOICES)) {
		if (typeof given[name] !== 'string' || !Object.hasOwn(choices, given[name])) return undefined;
		settings[name] = given[name];
	}
	for (const [name, { min, max }] of Object.entries(COVER_RANGES)) {
		const number = given[name];
		if (typeof number !== 'number' || !(number >= min && number <= max)) return undefined;
		settings[name] = number;
	}
	for (const name of ['overlapDigits', 'outline']) {
		if (typeof given[name] !== 'boolean') return undefined;
		settings[name] = given[name];
	}
	return settings as CoverSettings;
}

/** Everything a generated cover is drawn from */
export type Cover = {
	name: string;
	/** Every song's artwork, in the playlist's order */
	artwork: string[];
	settings: CoverSettings;
};

/** The same for the same cover, so a saved one can be checked against the playlist */
export function coverKey({ name, artwork, settings }: Cover) {
	const used = settingsInUse(settings, name);
	// only what's been changed, so covers don't go out of date when a setting's added
	const values = Object.keys(PLAIN)
		.toSorted()
		.map((key) => [key, used[key as keyof CoverSettings]])
		.filter(([key, value]) => value !== PLAIN[key as keyof CoverSettings]);
	return JSON.stringify([COVER_VERSION, name.trim(), artwork, values]);
}

/** A short number for some text (FNV-1a), the same in the browser as on the server */
function hash(text: string) {
	let value = 0x811c9dc5;
	for (let index = 0; index < text.length; index++) {
		value = Math.imul(value ^ text.charCodeAt(index), 0x01000193);
	}
	return value >>> 0;
}

/**
 * The address of a playlist's generated cover. It ends with a note of what's on
 * it, so an out-of-date one can be told apart, and browsers fetch a new one.
 */
export function coverURL(playlistID: string, cover: Cover) {
	const note = hash(coverKey(cover)).toString(16).padStart(8, '0');
	return `/playlist-covers/${playlistID}-generated.jpg?v=${note}`;
}

/** The songs' artwork in a shuffled order, the same each time for the same number; 0 leaves it be */
export function shuffled<Item>(items: Item[], seed: number): Item[] {
	const result = [...items];
	if (seed === 0) return result;
	let state = hash(String(seed));
	for (let index = result.length - 1; index > 0; index--) {
		// mulberry32
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		const other = ((mixed ^ (mixed >>> 14)) >>> 0) % (index + 1);
		[result[index], result[other]] = [result[other], result[index]];
	}
	return result;
}

/** The songs split into this many runs, as even as they go. With too few to go around, some are shared. */
export function split<Item>(items: Item[], count: number): Item[][] {
	if (items.length === 0) return Array.from({ length: count }, () => []);
	return Array.from({ length: count }, (_, group) => {
		const start = Math.floor((group * items.length) / count);
		const end = Math.floor(((group + 1) * items.length) / count);
		return items.slice(start, Math.max(end, start + 1));
	});
}

// --- Bringing out the blended artwork ---

/** How light, varied and colorful blended artwork is brought to, out of 255 */
const LEVELS = { light: 129, spread: 26, color: 88 };

/**
 * Blending many covers comes out flat and grey, and more so the more there are.
 * This stretches its contrast and color, in place, to about the same strength
 * whichever songs it's from; the settings go up or down from there. Artwork that
 * isn't blended starts out as it is.
 */
export function bringOut(
	pixels: Uint8ClampedArray,
	{ contrast, saturation }: Pick<CoverSettings, 'contrast' | 'saturation'>,
	blended = true
) {
	const count = pixels.length / 4;
	if (count === 0) return;
	const lightness = (at: number) =>
		0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2];

	let total = 0;
	let squares = 0;
	let color = 0;
	for (let at = 0; at < pixels.length; at += 4) {
		const light = lightness(at);
		total += light;
		squares += light * light;
		color +=
			Math.max(pixels[at], pixels[at + 1], pixels[at + 2]) -
			Math.min(pixels[at], pixels[at + 1], pixels[at + 2]);
	}
	const mean = blended ? total / count : LEVELS.light;
	const spread = Math.sqrt(Math.max(0, squares / count - mean * mean));
	const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

	const gain =
		(blended ? clamp(LEVELS.spread / Math.max(spread, 1), 1.5, 5) : 1) * (contrast / 100);
	const stretched = Math.max((color / count) * gain, 1);
	const boost = (blended ? clamp(LEVELS.color / stretched, 1, 3) : 1) * (saturation / 100);

	for (let at = 0; at < pixels.length; at += 4) {
		const light = lightness(at);
		const newLight = (light - mean) * gain + LEVELS.light;
		for (let channel = at; channel < at + 3; channel++) {
			pixels[channel] = newLight + (pixels[channel] - light) * gain * boost;
		}
	}
}

type RGB = [number, number, number];

function rgb(hex: string): RGB {
	return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as RGB;
}

/** The two colors each tint goes between, from dark to light */
const TINTS: Record<Exclude<CoverSettings['tint'], 'none'>, { dark: string; light: string }> = {
	teal: { dark: '#1f285d', light: '#4b849a' },
	mint: { dark: '#1f285d', light: '#98d8b1' },
	gray: { dark: '#000000', light: '#ffffff' }
};

/** Tints artwork and fades it into the background, in place */
export function colorIn(
	pixels: Uint8ClampedArray,
	{ tint, fade, background }: Pick<CoverSettings, 'tint' | 'fade' | 'background'>
) {
	if (tint === 'none' && fade === 0) return;
	const colors = tint === 'none' ? undefined : TINTS[tint];
	const dark = colors && rgb(colors.dark);
	const light = colors && rgb(colors.light);
	const behind = rgb(COLORS[background]);
	const faded = fade / 100;
	for (let at = 0; at < pixels.length; at += 4) {
		const gray = (0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2]) / 255;
		for (let channel = 0; channel < 3; channel++) {
			let value = pixels[at + channel];
			if (dark && light) {
				// like ink on colored paper: the dark one is as dark as it gets
				value = Math.max(dark[channel], gray * light[channel]);
			}
			pixels[at + channel] = value + (behind[channel] - value) * faded;
		}
	}
}

// --- Artwork side by side ---

export type Box = { x: number; y: number; width: number; height: number };

const COVER: Box = { x: 0, y: 0, width: COVER_SIZE, height: COVER_SIZE };

/** A length cut into this many parts with a gap between each: where each starts, and its size */
function cut(start: number, length: number, count: number, gap: number) {
	const size = (length - gap * (count - 1)) / count;
	return Array.from({ length: count }, (_, index) => ({ at: start + index * (size + gap), size }));
}

/** How many rows keep this many songs' artwork closest to square */
function squarestRows(count: number, { width, height }: Pick<Box, 'width' | 'height'>) {
	let best = 1;
	let closest = Infinity;
	for (let rows = 1; rows <= count; rows++) {
		const shape = Math.abs(Math.log(((width / (count / rows)) * rows) / height));
		if (shape < closest - 1e-9) {
			best = rows;
			closest = shape;
		}
	}
	return best;
}

/**
 * A place for each song's artwork in a box: in rows that each fill its width, so
 * there's no gap at the end whatever the number of songs
 */
export function gridOf(count: number, box: Box, rows: number, gap: number): Box[] {
	if (count === 0) return [];
	const songs = Array.from({ length: count }, (_, index) => index);
	const inRows = split(songs, Math.min(rows || squarestRows(count, box), count));
	return cut(box.y, box.height, inRows.length, gap).flatMap((row, index) =>
		cut(box.x, box.width, inRows[index].length, gap).map((column) => ({
			x: column.at,
			y: row.at,
			width: column.size,
			height: row.size
		}))
	);
}

/** A strip of the box for each song's artwork */
export function stripsOf(
	count: number,
	box: Box,
	direction: CoverSettings['direction'],
	gap: number
): Box[] {
	if (direction === 'across') {
		return cut(box.y, box.height, count, gap).map(({ at, size }) => ({
			...box,
			y: at,
			height: size
		}));
	}
	return cut(box.x, box.width, count, gap).map(({ at, size }) => ({ ...box, x: at, width: size }));
}

// --- The lettering ---

/** The fonts on covers: the site's own, and a heavy one for artwork to fill, wide for digits, and the 2024 cover's */
export type CoverFont = 'text' | 'heavy' | 'wide' | 'drawn';

/** How wide some text is, in a font and size */
export type CoverMeasure = (text: string, size: number, font: CoverFont) => number;

/** Some lettering, placed by the left of its baseline */
export type Lettering = {
	text: string;
	x: number;
	baseline: number;
	size: number;
	font: CoverFont;
	/** How much it's stretched sideways to fit */
	stretch: number;
};

type Color = keyof typeof COLORS;
export const COLORS = {
	navy: '#1f285d',
	teal: '#4b849a',
	mint: '#98d8b1',
	cream: '#ecf2cb',
	white: '#ffffff',
	charcoal: '#424242'
};

/** What goes with each background */
const ON: Record<CoverSettings['background'], { title: Color; year: Color }> = {
	cream: { title: 'navy', year: 'navy' },
	navy: { title: 'cream', year: 'mint' },
	mint: { title: 'navy', year: 'navy' },
	teal: { title: 'cream', year: 'cream' },
	white: { title: 'charcoal', year: 'charcoal' }
};

/** The color lettering is on a background, and the lines around it */
export function letteringColor(background: CoverSettings['background']) {
	return COLORS[ON[background].title];
}

/** Whether a background is light, with dark lettering */
export function isLight(background: CoverSettings['background']) {
	return background === 'cream' || background === 'mint' || background === 'white';
}

export type CoverLayout = {
	/** Where the artwork goes, behind any lettering */
	area: Box;
	/** A place for each song's artwork, when the title has a place among them: the featured song's first */
	tiles?: Box[];
	/** Lettering filled with artwork, or none when the artwork fills the cover */
	filled: Lettering[];
	/** Behind the lettering */
	blocks: Box[];
	texts: (Lettering & { color: string })[];
};

/** Every way to break words into this many lines, in order */
function* breaks(words: string[], count: number): Generator<string[]> {
	if (count === 1) {
		yield [words.join(' ')];
		return;
	}
	for (let first = 1; first <= words.length - count + 1; first++) {
		for (const rest of breaks(words.slice(first), count - 1)) {
			yield [words.slice(0, first).join(' '), ...rest];
		}
	}
}

/** Text over this many lines, broken so the widest is as narrow as it can be */
export function balance(text: string, count: number, measure: (text: string) => number): string[] {
	const words = text.split(/\s+/).filter(Boolean);
	let best: string[] = [];
	let narrowest = Infinity;
	for (const rows of breaks(words, Math.min(count, Math.max(words.length, 1)))) {
		const widest = Math.max(...rows.map(measure));
		if (widest < narrowest) {
			best = rows;
			narrowest = widest;
		}
	}
	return best;
}

type Fit = { size: number; least: number; maxRows: number; width: number; font: CoverFont };

/** The text as large as fits, on as few lines as that takes; cut short if even the smallest doesn't */
function fitRows(text: string, fit: Fit, measure: CoverMeasure) {
	for (let size = fit.size; size >= fit.least; size -= 2) {
		const width = (row: string) => measure(row, size, fit.font);
		for (let count = 1; count <= fit.maxRows; count++) {
			const rows = balance(text, count, width);
			if (rows.every((row) => width(row) <= fit.width)) return { size, rows };
		}
	}
	const width = (row: string) => measure(row, fit.least, fit.font);
	const all = wrapText(text, fit.width, width);
	const rows = all.slice(0, fit.maxRows);
	const last = [rows.at(-1) ?? '', ...all.slice(fit.maxRows)].join(' ');
	rows[rows.length - 1] = ellipsize(last, fit.width, width);
	return { size: fit.least, rows };
}

/** The title on blocks of color, a line to each, with the year over it, up from the bottom left */
function layoutBlocks(
	year: string,
	title: string,
	colors: (typeof ON)['navy'],
	measure: CoverMeasure
) {
	const left = 48;
	const pad = 26;
	const { size, rows } = fitRows(
		title,
		{ size: 132, least: 56, maxRows: 3, width: COVER_SIZE - 2 * (left + pad), font: 'text' },
		measure
	);
	const lines = rows.map((text) => ({ text, size, color: COLORS[colors.title] }));
	if (year) lines.unshift({ text: year, size: 60, color: COLORS[colors.year] });

	const blocks: CoverLayout['blocks'] = [];
	const texts: CoverLayout['texts'] = [];
	let y = COVER_SIZE - left - lines.reduce((height, line) => height + line.size + pad, 0);
	for (const line of lines) {
		const height = line.size + pad;
		const width = measure(line.text, line.size, 'text') + 2 * pad;
		blocks.push({ x: left, y, width, height });
		texts.push({
			...line,
			x: left + pad,
			baseline: y + 10 + line.size * 0.865,
			font: 'text',
			stretch: 1
		});
		y += height;
	}
	return { blocks, texts };
}

/** The title across the bottom, under the year: on one line, or two if it's long */
function titleBelow(title: string, color: string, measure: CoverMeasure): CoverLayout['texts'] {
	const width = COVER_SIZE - 128;
	const one = fitRows(title, { size: 84, least: 60, maxRows: 1, width, font: 'text' }, measure);
	const fits = measure(title, one.size, 'text') <= width;
	const { size, rows } = fits
		? one
		: fitRows(title, { size: 46, least: 34, maxRows: 2, width, font: 'text' }, measure);
	return rows.map((text, row) => ({
		text,
		x: 64,
		// two lines sit a little lower, to stay clear of the year
		baseline: (fits ? 954 : 966) - (rows.length - 1 - row) * size * 1.05,
		size,
		font: 'text' as const,
		stretch: 1,
		color
	}));
}

/** Lettering stretched to span a width */
function spanning(
	text: string,
	at: { x: number; baseline: number; width: number; size: number },
	measure: CoverMeasure
): Lettering {
	return {
		text,
		x: at.x,
		baseline: at.baseline,
		size: at.size,
		font: 'wide',
		stretch: at.width / Math.max(measure(text, at.size, 'wide'), 1)
	};
}

/** The year's digits, two over two: each on its own, so each can have its own artwork */
function layoutDigits(year: string, overlap: boolean, measure: CoverMeasure): Lettering[] {
	if (overlap) {
		const size = 720;
		const width = 560;
		// all stretched as much as a 0, so a 1 stays narrow, in the middle of its place
		const stretch = width / Math.max(measure('0', size, 'wide'), 1);
		return [...year].map((digit, index) => ({
			text: digit,
			x: (index % 2 ? 430 : 10) + (width - measure(digit, size, 'wide') * stretch) / 2,
			baseline: index < 2 ? 530 : 870,
			size,
			font: 'wide',
			stretch
		}));
	}
	return [0, 2].flatMap((start) => {
		const pair = year.slice(start, start + 2);
		const row = spanning(
			pair,
			{ x: 40, baseline: start === 0 ? 434 : 850, width: 920, size: 560 },
			measure
		);
		const second = row.x + measure(pair[0], row.size, 'wide') * row.stretch;
		return [
			{ ...row, text: pair[0] },
			{ ...row, text: pair[1], x: second }
		];
	});
}

type Fill = {
	width: number;
	height: number;
	maxRows: number;
	lineHeight: number;
	font: CoverFont;
	/** The largest it can be */
	size?: number;
	/** How far a line can be squeezed sideways to make it taller */
	squeeze?: number;
};

/** The text broken into the lines that let it be the largest in a space */
function fillRows(text: string, fill: Fill, measure: CoverMeasure) {
	const width = (row: string) => measure(row, 100, fill.font) / 100;
	const widest = (rows: string[]) => Math.max(...rows.map(width), 0.01);
	let best = { size: 0, rows: [text] };
	for (let count = 1; count <= fill.maxRows; count++) {
		const rows = balance(text, count, width);
		const size = Math.min(
			fill.size ?? Infinity,
			fill.width / (widest(rows) * (fill.squeeze ?? 1)),
			fill.height / (rows.length * fill.lineHeight)
		);
		if (size > best.size) best = { size, rows };
	}
	// measured again at its size, since fonts don't scale exactly
	const actual = Math.max(...best.rows.map((row) => measure(row, best.size, fill.font)), 1);
	return { ...best, stretch: Math.min(1, fill.width / actual) };
}

/** Rows of lettering, down from the first one's baseline */
function stackRows(
	{ rows, size, stretch }: ReturnType<typeof fillRows>,
	at: { x: number; baseline: number; lineHeight: number; font: CoverFont }
): Lettering[] {
	return rows.map((text, row) => ({
		text,
		x: at.x,
		baseline: at.baseline + row * size * at.lineHeight,
		size,
		font: at.font,
		stretch
	}));
}

/** The title as large as fills the cover, under the year if there is one */
function layoutTitle(title: string, year: string, measure: CoverMeasure): Lettering[] {
	const left = 48;
	const top = year ? 190 : 60;
	const lineHeight = 0.92;
	const fit = fillRows(
		title,
		{
			width: COVER_SIZE - 2 * left,
			height: COVER_SIZE - top - 60,
			maxRows: 5,
			lineHeight,
			font: 'heavy',
			squeeze: 0.8
		},
		measure
	);
	// the last line's descenders end where the bottom margin starts
	const last = COVER_SIZE - 60 - fit.size * 0.2;
	const baseline = last - (fit.rows.length - 1) * fit.size * lineHeight;
	return stackRows(fit, { x: left, baseline, lineHeight, font: 'heavy' });
}

type Words = { year: string; title: string; colors: (typeof ON)['navy']; songs: number };

/**
 * The title in a grid of artwork: across the cover between rows of it, beside the
 * featured song's, which is as tall as it is
 */
function layoutGrid(
	{ year, title, colors, songs }: Words,
	{ rows, gap, place, feature, titleHeight }: CoverSettings,
	measure: CoverMeasure
): CoverLayout {
	const featured = feature >= 1 && feature <= songs;
	const others = featured ? songs - 1 : songs;
	const height = others === 0 ? COVER_SIZE : (titleHeight / 100) * COVER_SIZE;
	const room = COVER_SIZE - height;

	const wanted = rows || squarestRows(others, { width: COVER_SIZE, height: room });
	const count = Math.min(wanted, others);
	const above = { top: 0, middle: Math.ceil(count / 2), bottom: count }[place];
	const below = count - above;
	// between the title and the artwork over and under it
	const gaps = gap * ((above ? 1 : 0) + (below ? 1 : 0));
	const rowHeight = count
		? (room - gaps - gap * (Math.max(above - 1, 0) + Math.max(below - 1, 0))) / count
		: 0;
	const y = above * (rowHeight + gap);

	const inRows = split(Array.from({ length: others }), Math.max(count, 1));
	const tiles = inRows.slice(0, count).flatMap((row, index) =>
		cut(0, COVER_SIZE, row.length, gap).map(({ at, size }) => ({
			x: at,
			y:
				index < above
					? index * (rowHeight + gap)
					: y + height + gap + (index - above) * (rowHeight + gap),
			width: size,
			height: rowHeight
		}))
	);
	// never so wide that the title's squeezed out
	const side = featured ? Math.min(height, COVER_SIZE / 2) : 0;
	if (featured) tiles.unshift({ x: COVER_SIZE - side, y, width: side, height });

	const pad = 36;
	const yearSize = year ? Math.min(46, height * 0.16) : 0;
	const lineHeight = 0.98;
	const fit = fillRows(
		title,
		{
			width: COVER_SIZE - side - (featured ? gap : 0) - 2 * pad,
			height: height - 1.6 * pad - yearSize * 1.4,
			maxRows: 4,
			lineHeight,
			font: 'text',
			size: 150
		},
		measure
	);
	const last = y + height - pad * 0.8 - fit.size * 0.2;
	const lines = stackRows(fit, {
		x: pad,
		baseline: last - (fit.rows.length - 1) * fit.size * lineHeight,
		lineHeight,
		font: 'text'
	});
	const texts = lines.map((line) => ({ ...line, color: COLORS[colors.title] }));
	if (year) {
		texts.unshift({
			text: year,
			x: pad,
			baseline: y + pad * 0.8 + yearSize * 0.8,
			size: yearSize,
			font: 'text',
			stretch: 1,
			color: COLORS[colors.year]
		});
	}
	return { area: COVER, tiles, filled: [], blocks: [], texts };
}

/** The year large on a strip along the top or bottom, and the title beside it, like the 2024 cover */
function layoutStrip(
	{ year, title, colors }: Words,
	{ place, titleHeight, lettering }: CoverSettings,
	measure: CoverMeasure
): CoverLayout {
	const height = (titleHeight / 100) * COVER_SIZE;
	const top = place === 'top' ? 0 : COVER_SIZE - height;
	const font = lettering === 'drawn' ? 'drawn' : 'text';
	const pad = 26;
	const middle = top + height / 2;
	// capitals and digits are about this much of the size
	const caps = 0.73;

	const texts: CoverLayout['texts'] = [];
	let left = pad;
	if (year) {
		// no more than a little over half the width
		const size = Math.min(height, (560 * 100) / Math.max(measure(year, 100, font), 1));
		texts.push({
			text: year,
			x: pad,
			baseline: middle + (size * caps) / 2,
			size,
			font,
			stretch: 1,
			color: COLORS[colors.year]
		});
		left += measure(year, size, font) + 34;
	}
	const lineHeight = 1.08;
	const width = COVER_SIZE - pad - left;
	const fit = fillRows(
		title,
		{ width, height: height * 0.86, maxRows: 3, lineHeight, font, size: height * 0.6 },
		measure
	);
	const tall = (fit.rows.length - 1) * fit.size * lineHeight + fit.size * caps;
	const lines = stackRows(fit, {
		x: left,
		baseline: middle - tall / 2 + fit.size * caps,
		lineHeight,
		font
	});
	texts.push(...lines.map((line) => ({ ...line, color: COLORS[colors.title] })));
	const area = { ...COVER, y: place === 'top' ? height : 0, height: COVER_SIZE - height };
	return { area, filled: [], blocks: [], texts };
}

/** The title large over the artwork, and the year in the corner */
function layoutOver(
	{ year, title, colors }: Words,
	{ place, titleSize }: CoverSettings,
	measure: CoverMeasure
): CoverLayout {
	const margin = 48;
	const top = year ? 160 : margin;
	const lineHeight = 0.88;
	const room = COVER_SIZE - top - margin;
	const largest = fillRows(
		title,
		{
			width: COVER_SIZE - 2 * margin,
			height: room,
			maxRows: 5,
			lineHeight,
			font: 'text',
			size: 240
		},
		measure
	);
	const size = largest.size * (titleSize / 100);
	const tall = largest.rows.length * size * lineHeight;
	const start = { top, middle: top + (room - tall) / 2, bottom: COVER_SIZE - margin - tall }[place];
	const lines = stackRows(
		{ ...largest, size },
		{ x: margin - size * 0.03, baseline: start + size * 0.72, lineHeight, font: 'text' }
	);
	const texts = lines.map((line) => ({ ...line, color: COLORS[colors.title] }));
	if (year) {
		texts.unshift({
			text: year,
			x: margin,
			baseline: 118,
			size: 84,
			font: 'text',
			stretch: 1,
			color: COLORS[colors.year]
		});
	}
	return { area: COVER, filled: [], blocks: [], texts };
}

/** Where everything goes, for this many songs. Takes the settings in use; see `settingsInUse`. */
export function layoutCover(
	name: string,
	settings: CoverSettings,
	songs: number,
	measure: CoverMeasure
): CoverLayout {
	const { layout, background, overlapDigits } = settings;
	const { year: prefix, title } = playlistTitle(name.trim());
	const year = coverYear(name);
	const colors = ON[background];
	const words = { year: prefix, title, colors, songs };
	const titleColor = COLORS[colors.title];

	switch (layout) {
		case 'grid':
			return layoutGrid(words, settings, measure);
		case 'strip':
			return layoutStrip(words, settings, measure);
		case 'over':
			return layoutOver(words, settings, measure);
		case 'blocks':
			return { area: COVER, filled: [], ...layoutBlocks(prefix, title, colors, measure) };
		case 'year':
			return {
				area: COVER,
				filled: layoutDigits(year, overlapDigits, measure),
				blocks: [],
				texts: titleBelow(title, titleColor, measure)
			};
		case 'years':
			return {
				area: COVER,
				filled: [0, 1, 2, 3].map((row) =>
					spanning(year, { x: 40, baseline: 228 + row * 206, width: 920, size: 268 }, measure)
				),
				blocks: [],
				texts: titleBelow(title, titleColor, measure)
			};
		case 'title':
			return {
				area: COVER,
				filled: layoutTitle(title, prefix, measure),
				blocks: [],
				texts: prefix
					? [
							{
								text: prefix,
								x: 52,
								baseline: 142,
								size: 110,
								font: 'text',
								stretch: 1,
								color: COLORS[colors.year]
							}
						]
					: []
			};
	}
}
