// The picture that shows when a song's page is shared: its number, name and
// artist, the lines picked from it, and its cover. Laid out here without the
// DOM, so it can be tested, then drawn on a canvas in the browser.

import type { LyricLine, Track } from './playlist';

/**
 * Bumped when the design changes, so every saved picture counts as out of
 * date and is made again
 */
export const CARD_VERSION = 1;

/** The size of the picture, laid out in these units and saved at twice the size */
export const CARD = { width: 1200, height: 630, scale: 2 };

const COLORS = { navy: '#1f285d', teal: '#4b849a', mint: '#98d8b1', cream: '#ecf2cb' };
const FONT = "'Inter Tight', system-ui, sans-serif";

/** Everything on the picture */
export type ShareCard = {
	version: number;
	number: number;
	name: string;
	artist: string;
	img: string;
	/** The playlist's slug, for the address at the bottom */
	playlist: string;
	/** The lines picked to share, with the verse breaks between them */
	lines: LyricLine[];
};

/** What goes on a song's picture */
export function shareCardFor(
	track: Pick<Track, 'number' | 'name' | 'artist' | 'img' | 'lines'>,
	playlist: string
): ShareCard {
	return {
		version: CARD_VERSION,
		number: track.number,
		name: track.name,
		artist: track.artist,
		img: track.img,
		playlist,
		lines: sharedLines(track.lines ?? [])
	};
}

/**
 * The lines picked to share, in order: a verse break between two of them
 * stays, as does one between picked lines with unpicked ones in between
 */
export function sharedLines(lines: LyricLine[]): LyricLine[] {
	const shared: LyricLine[] = [];
	let broke = false;
	for (const line of lines) {
		if (line.spacer) {
			broke = shared.length > 0;
		} else if (line.words && line.share) {
			if (broke) {
				shared.push({ spacer: true });
			}
			shared.push({ words: line.words });
			broke = false;
		}
	}
	return shared;
}

/** The same for the same picture, so a saved picture can be checked against the song */
export function cardKey(card: ShareCard) {
	return JSON.stringify([
		card.version,
		card.number,
		card.name,
		card.artist,
		card.img,
		card.playlist,
		card.lines.map((line) => (line.spacer ? null : line.words))
	]);
}

/** How wide some text is, at a size and weight */
export type Measure = (text: string, size: number, weight: number) => number;

type Text = { text: string; x: number; y: number; size: number; weight: number; color: string };
type Rect = { x: number; y: number; width: number; height: number; color: string };

/** Where everything goes, in the picture's units, with text placed by its top */
export type CardLayout = { texts: Text[]; rects: Rect[]; cover: Omit<Rect, 'color'> };

const MARGIN = 64;
const COVER = { size: 470, shadow: 14 };
const GAP = 56;
const TITLE = { size: 48, least: 36, weight: 600, lineHeight: 1.1, maxLines: 2 };
const ARTIST = { size: 28, weight: 500 };
const LYRICS = {
	size: 30,
	least: 18,
	weight: 400,
	lineHeight: 1.3,
	spacer: 0.6,
	bar: 4,
	indent: 24
};
const FOOTER = { size: 22, weight: 500, square: 12 };

/** Breaks text into lines no wider than `width`, between words; a word too long for one line has one to itself */
export function wrapText(text: string, width: number, measure: (text: string) => number): string[] {
	const rows: string[] = [];
	let row = '';
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const longer = row ? `${row} ${word}` : word;
		if (row && measure(longer) > width) {
			rows.push(row);
			row = word;
		} else {
			row = longer;
		}
	}
	if (row) {
		rows.push(row);
	}
	return rows;
}

/** Cuts text short with an ellipsis, if it's wider than `width` */
function fit(text: string, width: number, measure: (text: string) => number) {
	if (measure(text) <= width) {
		return text;
	}
	let cut = text;
	while (cut.length > 1 && measure(`${cut}…`) > width) {
		cut = cut.slice(0, -1).trimEnd();
	}
	return `${cut}…`;
}

/** At most `count` rows, the last cut short with an ellipsis if there was more */
function atMost(rows: string[], count: number, width: number, measure: (text: string) => number) {
	if (rows.length <= count) {
		return rows;
	}
	const kept = rows.slice(0, count);
	kept[count - 1] = fit(`${kept[count - 1]} ${rows.slice(count).join(' ')}`, width, measure);
	return kept;
}

/** The lyrics wrapped to `width` at `size`: each row's text, or null for a verse break */
function lyricRows(lines: LyricLine[], width: number, size: number, measure: Measure) {
	return lines.flatMap((line) =>
		line.spacer
			? [null]
			: wrapText(line.words ?? '', width, (text) => measure(text, size, LYRICS.weight))
	);
}

function heightOf(rows: (string | null)[], size: number) {
	return rows.reduce(
		(height, row) => height + (row === null ? size * LYRICS.spacer : size * LYRICS.lineHeight),
		0
	);
}

/**
 * Where everything on the picture goes: the cover on the right, with the
 * site's offset shadow; on the left the number and name (smaller, and over
 * two lines, if it's long), the artist, then the lines in as big a size as
 * fits between them and the address at the bottom
 */
export function layoutCard(card: ShareCard, measure: Measure): CardLayout {
	const texts: Text[] = [];
	const rects: Rect[] = [
		{ x: 0, y: 0, width: CARD.width, height: CARD.height, color: COLORS.cream }
	];

	const coverX = CARD.width - MARGIN - COVER.size;
	const coverY = (CARD.height - COVER.size) / 2;
	rects.push({
		x: coverX + COVER.shadow,
		y: coverY + COVER.shadow,
		width: COVER.size,
		height: COVER.size,
		color: COLORS.teal
	});
	const cover = { x: coverX, y: coverY, width: COVER.size, height: COVER.size };

	const left = MARGIN;
	const width = coverX - GAP - left;

	// The number, then the name beside it, wrapping under itself
	let titleSize = TITLE.size;
	const number = `${card.number}.`;
	const titleRows = (size: number) => {
		const numberWidth = measure(number, size, TITLE.weight) + size * 0.3;
		const nameWidth = width - numberWidth;
		const measureName = (text: string) => measure(text, size, TITLE.weight);
		return { numberWidth, nameWidth, rows: wrapText(card.name, nameWidth, measureName) };
	};
	let title = titleRows(titleSize);
	while (title.rows.length > 1 && titleSize > TITLE.least) {
		titleSize -= 2;
		title = titleRows(titleSize);
	}
	const nameRows = atMost(title.rows, TITLE.maxLines, title.nameWidth, (text) =>
		measure(text, titleSize, TITLE.weight)
	);
	let y = MARGIN;
	texts.push({
		text: number,
		x: left,
		y,
		size: titleSize,
		weight: TITLE.weight,
		color: COLORS.teal
	});
	for (const row of nameRows) {
		texts.push({
			text: row,
			x: left + title.numberWidth,
			y,
			size: titleSize,
			weight: TITLE.weight,
			color: COLORS.navy
		});
		y += titleSize * TITLE.lineHeight;
	}
	y += 6;
	const artist = fit(`by ${card.artist}`, width - title.numberWidth, (text) =>
		measure(text, ARTIST.size, ARTIST.weight)
	);
	texts.push({
		text: artist,
		x: left + title.numberWidth,
		y,
		size: ARTIST.size,
		weight: ARTIST.weight,
		color: COLORS.teal
	});
	const lyricsTop = y + ARTIST.size * 1.2 + 36;

	// The address at the bottom, after the site's three squares
	const footerY = CARD.height - MARGIN - FOOTER.size;
	const squareY = footerY + (FOOTER.size - FOOTER.square) / 2 + 1;
	[COLORS.navy, COLORS.teal, COLORS.mint].forEach((color, index) => {
		rects.push({
			x: left + index * FOOTER.square,
			y: squareY,
			width: FOOTER.square,
			height: FOOTER.square,
			color
		});
	});
	texts.push({
		text: `bladebarringer.com/playlists/${card.playlist}`,
		x: left + FOOTER.square * 3 + 14,
		y: footerY,
		size: FOOTER.size,
		weight: FOOTER.weight,
		color: COLORS.navy
	});
	const lyricsBottom = footerY - 36;

	// The lines: as big as fits, then cut short if even the smallest doesn't
	if (card.lines.length > 0) {
		const room = lyricsBottom - lyricsTop;
		const textWidth = width - LYRICS.indent;
		let size = LYRICS.size;
		let rows = lyricRows(card.lines, textWidth, size, measure);
		while (heightOf(rows, size) > room && size > LYRICS.least) {
			size -= 1;
			rows = lyricRows(card.lines, textWidth, size, measure);
		}
		while (rows.length > 1 && heightOf(rows, size) > room) {
			rows = rows.slice(0, -1);
			while (rows.at(-1) === null) {
				rows = rows.slice(0, -1);
			}
			const last = rows.length - 1;
			rows[last] = fit(`${(rows[last] ?? '').replace(/…$/, '')}…`, textWidth, (text) =>
				measure(text, size, LYRICS.weight)
			);
		}

		const height = heightOf(rows, size);
		let rowY = lyricsTop + (room - height) / 2;
		rects.push({
			x: left,
			y: rowY,
			width: LYRICS.bar,
			height,
			color: COLORS.teal
		});
		for (const row of rows) {
			if (row === null) {
				rowY += size * LYRICS.spacer;
				continue;
			}
			texts.push({
				text: row,
				x: left + LYRICS.indent,
				y: rowY + (size * (LYRICS.lineHeight - 1)) / 2,
				size,
				weight: LYRICS.weight,
				color: COLORS.navy
			});
			rowY += size * LYRICS.lineHeight;
		}
	}

	return { texts, rects, cover };
}

/** The font for some text on the picture, as the canvas takes it */
export function fontFor(size: number, weight: number) {
	return `${weight} ${size}px ${FONT}`;
}

/** Draws the picture, at its full size, with the cover cropped square to fill its spot */
export function drawCard(
	ctx: CanvasRenderingContext2D,
	layout: CardLayout,
	cover: CanvasImageSource & { width: number; height: number }
) {
	ctx.save();
	ctx.scale(CARD.scale, CARD.scale);
	for (const rect of layout.rects) {
		ctx.fillStyle = rect.color;
		ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
	}
	const side = Math.min(cover.width, cover.height);
	ctx.drawImage(
		cover,
		(cover.width - side) / 2,
		(cover.height - side) / 2,
		side,
		side,
		layout.cover.x,
		layout.cover.y,
		layout.cover.width,
		layout.cover.height
	);
	ctx.textBaseline = 'top';
	for (const text of layout.texts) {
		ctx.font = fontFor(text.size, text.weight);
		ctx.fillStyle = text.color;
		ctx.fillText(text.text, text.x, text.y);
	}
	ctx.restore();
}

/** The Google Fonts stylesheet for the picture's font, for a page that draws it */
export const CARD_FONTS_URL =
	'https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap';

async function loadImage(src: string) {
	const image = new Image();
	image.src = src;
	await image.decode();
	return image;
}

/**
 * Draws a song's picture onto a canvas (a new one, if not given), at the size
 * it's saved, once its fonts and cover have loaded. In the browser only.
 */
export async function renderCard(card: ShareCard, canvas = document.createElement('canvas')) {
	await Promise.all(
		[TITLE.weight, ARTIST.weight, LYRICS.weight].map((weight) =>
			document.fonts.load(fontFor(20, weight))
		)
	);
	const cover = await loadImage(card.img);
	canvas.width = CARD.width * CARD.scale;
	canvas.height = CARD.height * CARD.scale;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		throw new Error('Could not draw the share image');
	}
	const measure: Measure = (text, size, weight) => {
		ctx.font = fontFor(size, weight);
		return ctx.measureText(text).width;
	};
	drawCard(ctx, layoutCard(card, measure), cover);
	return canvas;
}
