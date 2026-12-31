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
		title: 'Inside the title'
	},
	overlap: {
		stacked: 'Stacked',
		turned: 'Turned',
		shifted: 'Shifted',
		shrinking: 'Shrinking',
		woven: 'Woven'
	},
	pattern: { none: 'None', mirrored: 'Mirrored', tiled: 'Tiled' },
	grouping: { all: 'All together', digits: 'Split between digits', inks: 'Three inks' },
	background: { cream: 'Cream', navy: 'Navy', mint: 'Mint', teal: 'Teal' },
	border: { none: 'None', navy: 'Navy', teal: 'Teal', mint: 'Mint', cream: 'Cream' }
} as const;

type Choices = typeof COVER_CHOICES;

export type CoverSettings = { [Name in keyof Choices]: keyof Choices[Name] } & {
	/** How far each cover is turned, shifted or shrunk from the last, or how strong the weave is */
	amount: number;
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
	{ name: 'Big title', settings: { ...CREAM, layout: 'title' } }
];

/** How far each overlap goes when it's first picked */
export const COVER_AMOUNTS: Record<CoverSettings['overlap'], number> = {
	stacked: 50,
	turned: 100,
	shifted: 60,
	shrinking: 85,
	woven: 50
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

/**
 * The settings as they're drawn for a playlist: the ones that don't go with its
 * name or with each other give way, without being forgotten
 */
export function settingsInUse(settings: CoverSettings, name: string): CoverSettings {
	const used = { ...settings };
	if (!coverYear(name) && (used.layout === 'year' || used.layout === 'years')) {
		used.layout = 'title';
	}
	if (used.layout !== 'year') {
		used.overlapDigits = false;
		if (used.grouping === 'digits') used.grouping = 'all';
	}
	if (used.layout === 'blocks') {
		used.outline = false;
	}
	// one the same color as the background wouldn't show
	if (used.border === used.background) {
		used.border = 'none';
	}
	if (used.border === 'none') {
		used.borderWidth = 0;
	}
	return used;
}

/** Settings from a file or the editor, or undefined if any is missing or isn't one of its choices */
export function parseCoverSettings(value: unknown): CoverSettings | undefined {
	if (typeof value !== 'object' || value === null) return undefined;
	const given = value as Record<string, unknown>;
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
	const values = Object.keys(PLAIN).map((key) => used[key as keyof CoverSettings]);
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
 * whichever songs it's from; the settings go up or down from there.
 */
export function bringOut(
	pixels: Uint8ClampedArray,
	{ contrast, saturation }: Pick<CoverSettings, 'contrast' | 'saturation'>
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
	const mean = total / count;
	const spread = Math.sqrt(Math.max(0, squares / count - mean * mean));
	const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

	const gain = clamp(LEVELS.spread / Math.max(spread, 1), 1.5, 5) * (contrast / 100);
	const stretched = Math.max((color / count) * gain, 1);
	const boost = clamp(LEVELS.color / stretched, 1, 3) * (saturation / 100);

	for (let at = 0; at < pixels.length; at += 4) {
		const light = lightness(at);
		const newLight = (light - mean) * gain + LEVELS.light;
		for (let channel = at; channel < at + 3; channel++) {
			pixels[channel] = newLight + (pixels[channel] - light) * gain * boost;
		}
	}
}

// --- The lettering ---

/** The fonts on covers: the site's own, and a heavy one for artwork to fill, wide for digits */
export type CoverFont = 'text' | 'heavy' | 'wide';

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
export const COLORS = { navy: '#1f285d', teal: '#4b849a', mint: '#98d8b1', cream: '#ecf2cb' };

/** What goes with each background */
const ON: Record<CoverSettings['background'], { title: Color; year: Color }> = {
	cream: { title: 'navy', year: 'navy' },
	navy: { title: 'cream', year: 'mint' },
	mint: { title: 'navy', year: 'navy' },
	teal: { title: 'cream', year: 'cream' }
};

export type CoverLayout = {
	/** Lettering filled with artwork, or none when the artwork fills the cover */
	filled: Lettering[];
	/** Behind the lettering */
	blocks: { x: number; y: number; width: number; height: number }[];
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

/** The title as large as fills the cover, under the year if there is one */
function layoutTitle(title: string, year: string, measure: CoverMeasure): Lettering[] {
	const left = 48;
	const width = COVER_SIZE - 2 * left;
	const top = year ? 190 : 60;
	const height = COVER_SIZE - top - 60;
	const lineHeight = 0.92;
	// a line can be squeezed this much sideways to make it taller
	const squeeze = 0.8;

	let best = { size: 0, rows: [title] };
	for (let count = 1; count <= 5; count++) {
		const rows = balance(title, count, (row) => measure(row, 100, 'heavy'));
		const widest = Math.max(...rows.map((row) => measure(row, 100, 'heavy')), 1);
		const size = Math.min((width * 100) / (widest * squeeze), height / (rows.length * lineHeight));
		if (size > best.size) best = { size, rows };
	}
	const { size, rows } = best;
	const widest = Math.max(...rows.map((row) => measure(row, size, 'heavy')), 1);
	const stretch = Math.min(1, width / widest);
	// the last line's descenders end where the bottom margin starts
	const last = COVER_SIZE - 60 - size * 0.2;
	return rows.map((text, row) => ({
		text,
		x: left,
		baseline: last - (rows.length - 1 - row) * size * lineHeight,
		size,
		font: 'heavy' as const,
		stretch
	}));
}

/** Where the lettering goes. Takes the settings in use; see `settingsInUse`. */
export function layoutCover(
	name: string,
	{ layout, background, overlapDigits }: CoverSettings,
	measure: CoverMeasure
): CoverLayout {
	const { year: prefix, title } = playlistTitle(name.trim());
	const year = coverYear(name);
	const colors = ON[background];
	const titleColor = COLORS[colors.title];

	switch (layout) {
		case 'blocks':
			return { filled: [], ...layoutBlocks(prefix, title, colors, measure) };
		case 'year':
			return {
				filled: layoutDigits(year, overlapDigits, measure),
				blocks: [],
				texts: titleBelow(title, titleColor, measure)
			};
		case 'years':
			return {
				filled: [0, 1, 2, 3].map((row) =>
					spanning(year, { x: 40, baseline: 228 + row * 206, width: 920, size: 268 }, measure)
				),
				blocks: [],
				texts: titleBelow(title, titleColor, measure)
			};
		case 'title':
			return {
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
