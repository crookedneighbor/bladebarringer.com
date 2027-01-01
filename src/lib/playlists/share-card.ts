// The pictures that show when a page is shared, made to look like the pages. A
// song's has its cover, and its number, name and artist on the cover's color; a
// playlist's has its cover, year and title, and every song's color and cover. Laid out here without the DOM, so they can be tested,
// then drawn on a canvas in the browser.

import { pageColors } from './page-colors';
import { playlistTitle, splitTrackName, type Track } from './playlist';

/**
 * Bumped when the design changes, so every saved picture counts as out of
 * date and is made again
 */
export const CARD_VERSION = 2;

/** The size of the picture, laid out in these units and saved at twice the size */
export const CARD = { width: 1200, height: 630, scale: 2 };

const COLORS = {
	navy: '#1f285d',
	teal: '#4b849a',
	mint: '#98d8b1',
	cream: '#ecf2cb',
	deep: '#31667b'
};
const FONT = "'Inter Tight', system-ui, sans-serif";

/** Everything on the picture */
export type ShareCard = {
	version: number;
	number: number;
	name: string;
	artist: string;
	img: string;
	/** The song's page colors */
	colors: { background: string; ink: string };
	/** The playlist's slug, for the address at the bottom */
	playlist: string;
};

/** What goes on a song's picture */
export function shareCardFor(
	track: Pick<Track, 'number' | 'name' | 'artist' | 'img' | 'color' | 'colorOverride'>,
	playlist: string
): ShareCard {
	return {
		version: CARD_VERSION,
		number: track.number,
		name: track.name,
		artist: track.artist,
		img: track.img,
		colors: pageColors(track),
		playlist
	};
}

/** The same for the same picture, so a saved picture can be checked against the song */
export function cardKey(card: ShareCard) {
	return JSON.stringify([
		card.version,
		card.number,
		card.name,
		card.artist,
		card.img,
		card.colors.background,
		card.colors.ink,
		card.playlist
	]);
}

/** Everything on a playlist's picture */
export type PlaylistCard = {
	version: number;
	/** The playlist's slug, for the address at the bottom */
	playlist: string;
	name: string;
	img: string;
	/** Every song's cover, in the playlist's order */
	covers: string[];
	/** Every song's page color, in the same order */
	colors: string[];
};

/** What goes on a playlist's picture */
export function playlistCardFor(
	playlist: { slug: string; name: string; image: string },
	tracks: Pick<Track, 'number' | 'img' | 'color' | 'colorOverride'>[]
): PlaylistCard {
	const inOrder = tracks.toSorted((a, b) => a.number - b.number);
	return {
		version: CARD_VERSION,
		playlist: playlist.slug,
		name: playlist.name,
		img: playlist.image,
		covers: inOrder.map((track) => track.img),
		colors: inOrder.map((track) => pageColors(track).background)
	};
}

/** The same for the same picture, so a saved picture can be checked against the playlist */
export function playlistCardKey(card: PlaylistCard) {
	return JSON.stringify([
		card.version,
		card.playlist,
		card.name,
		card.img,
		card.covers,
		card.colors
	]);
}

/** How wide some text is, at a size and weight */
export type Measure = (text: string, size: number, weight: number) => number;

type Box = { x: number; y: number; width: number; height: number };
type Text = { text: string; x: number; y: number; size: number; weight: number; color: string };
type Rect = Box & { color: string };
/** A picture, cropped square to fill its box */
type Picture = Box & { src: string };

/** Where everything goes, in the picture's units, with text placed by its top */
export type CardLayout = { texts: Text[]; rects: Rect[]; pictures: Picture[] };

const MARGIN = 56;
const COVER = { size: CARD.height - MARGIN * 2 };
/** Where the right side starts, as far from the cover as the cover is from the edge */
const SPLIT = MARGIN * 2 + COVER.size;
/** Between the edge of a song's color and its text */
const SIDE = 48;
const NUMBER = { size: 34, weight: 500 };
const TITLE = { size: 84, least: 46, weight: 500, lineHeight: 1.02, maxLines: 3 };
const DETAIL = { size: 24, weight: 500 };
const ARTIST = { size: 34, weight: 500 };
const FOOTER = { size: 22, weight: 500, square: 12 };
const EYEBROW = { size: 22, weight: 600 };
const PLAYLIST_TITLE = { size: 64, least: 40, weight: 500, lineHeight: 1.04, maxLines: 2 };
/** A song on a playlist's picture, and the gap between its color and its cover */
const TILE = { gap: 8, split: 4, aspect: 1.6 };

/** Breaks text into lines no wider than `width`, between words (but not at non-breaking spaces); a word too long for one line has one to itself */
export function wrapText(text: string, width: number, measure: (text: string) => number): string[] {
	const rows: string[] = [];
	let row = '';
	for (const word of text.split(/[^\S\u00a0]+/).filter(Boolean)) {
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
export function ellipsize(text: string, width: number, measure: (text: string) => number) {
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
	kept[count - 1] = ellipsize(`${kept[count - 1]} ${rows.slice(count).join(' ')}`, width, measure);
	return kept;
}

/** The cover, square in the middle of the picture's height */
function placeCover(x: number, src: string): Picture {
	const y = (CARD.height - COVER.size) / 2;
	return { src, x, y, width: COVER.size, height: COVER.size };
}

/** The address at the bottom, after the site's three squares; gives the top of the address */
function placeFooter(
	left: number,
	playlist: string,
	color: string,
	squares: string[],
	texts: Text[],
	rects: Rect[]
) {
	const footerY = CARD.height - MARGIN - FOOTER.size;
	const squareY = footerY + (FOOTER.size - FOOTER.square) / 2 + 1;
	squares.forEach((color, index) => {
		rects.push({
			x: left + index * FOOTER.square,
			y: squareY,
			width: FOOTER.square,
			height: FOOTER.square,
			color
		});
	});
	texts.push({
		text: `bladebarringer.com/playlists/${playlist}`,
		x: left + FOOTER.square * squares.length + 14,
		y: footerY,
		size: FOOTER.size,
		weight: FOOTER.weight,
		color
	});
	return footerY;
}

/**
 * Where everything on a song's picture goes, like its page: the cover on cream
 * on the left; on the right, on the cover's color, the number, the name
 * (smaller, and over a few lines, if it's long), who's featured and the artist,
 * with the address at the bottom
 */
export function layoutCard(card: ShareCard, measure: Measure): CardLayout {
	const { background, ink } = card.colors;
	const texts: Text[] = [];
	const rects: Rect[] = [
		{ x: 0, y: 0, width: CARD.width, height: CARD.height, color: COLORS.cream },
		{ x: SPLIT, y: 0, width: CARD.width - SPLIT, height: CARD.height, color: background }
	];
	const pictures = [placeCover(MARGIN, card.img)];

	const left = SPLIT + SIDE;
	const width = CARD.width - MARGIN - left;
	// The squares in the text's color, fading, since the site's own might not show here
	placeFooter(left, card.playlist, ink, [ink, `${ink}99`, `${ink}55`], texts, rects);

	const { title, detail } = splitTrackName(card.name);
	// A bracket with a space inside it, like "( I", stays with its word
	const unbroken = title.replace(/([([]) /g, '$1\u00a0').replace(/ ([)\]])/g, '\u00a0$1');
	let titleSize = TITLE.size;
	const titleRows = (size: number) =>
		wrapText(unbroken, width, (text) => measure(text, size, TITLE.weight));
	// Smaller until it fits on two lines, with every word on it, or as small as it goes
	const tooBig = (rows: string[]) =>
		rows.length > 2 || rows.some((row) => measure(row, titleSize, TITLE.weight) > width);
	let rows = titleRows(titleSize);
	while (tooBig(rows) && titleSize > TITLE.least) {
		titleSize -= 2;
		rows = titleRows(titleSize);
	}
	const measureTitle = (text: string) => measure(text, titleSize, TITLE.weight);
	const nameRows = atMost(rows, TITLE.maxLines, width, measureTitle).map((row) =>
		ellipsize(row, width, measureTitle)
	);

	let y = MARGIN;
	/** Over two lines if it's long, and cut short if that's not enough, then room under it */
	const addText = (
		text: string,
		{ size, weight }: { size: number; weight: number },
		gap: number
	) => {
		const measureText = (part: string) => measure(part, size, weight);
		const rows = atMost(wrapText(text, width, measureText), 2, width, measureText);
		for (const row of rows) {
			texts.push({
				text: ellipsize(row, width, measureText),
				x: left,
				y,
				size,
				weight,
				color: ink
			});
			y += size * 1.2;
		}
		y += gap;
	};

	addText(`No. ${card.number}`, NUMBER, 18);
	for (const row of nameRows) {
		texts.push({ text: row, x: left, y, size: titleSize, weight: TITLE.weight, color: ink });
		y += titleSize * TITLE.lineHeight;
	}
	y += 14;
	if (detail) {
		addText(detail, DETAIL, 8);
	}
	addText(`by ${card.artist}`, ARTIST, 0);

	return { texts, rects, pictures };
}

/**
 * The columns and rows of `count` tiles that fit `width` by `height` with the
 * biggest tiles, each at least `aspect` times as wide as it's tall; `size` is how tall
 */
export function gridFor(count: number, width: number, height: number, gap: number, aspect = 1) {
	let best = { columns: 1, rows: count, size: 0 };
	for (let columns = 1; columns <= count; columns++) {
		const rows = Math.ceil(count / columns);
		const size = Math.min(
			(width - gap * (columns - 1)) / columns / aspect,
			(height - gap * (rows - 1)) / rows
		);
		if (size > best.size) {
			best = { columns, rows, size: Math.floor(size) };
		}
	}
	return best;
}

/**
 * Where everything on a playlist's picture goes: its cover on the left; on the
 * right the year and number of songs, the title (smaller, and over two lines,
 * if it's long), the songs, and the address at the bottom. Each song is a small
 * version of its row on the playlist's page: a band of its color, then its
 * cover, running off to the picture's right edge.
 */
export function layoutPlaylistCard(card: PlaylistCard, measure: Measure): CardLayout {
	const texts: Text[] = [];
	const rects: Rect[] = [
		{ x: 0, y: 0, width: CARD.width, height: CARD.height, color: COLORS.cream }
	];
	const pictures = [placeCover(MARGIN, card.img)];

	const left = SPLIT;
	const width = CARD.width - MARGIN - left;
	const { year, title } = playlistTitle(card.name);
	const songs = `${card.covers.length} ${card.covers.length === 1 ? 'song' : 'songs'}`;

	let y = MARGIN;
	texts.push({
		text: ellipsize(year ? `${year} · ${songs}` : songs, width, (text) =>
			measure(text, EYEBROW.size, EYEBROW.weight)
		),
		x: left,
		y,
		size: EYEBROW.size,
		weight: EYEBROW.weight,
		color: COLORS.deep
	});
	y += EYEBROW.size * 1.2 + 12;

	let titleSize = PLAYLIST_TITLE.size;
	const titleRows = (size: number) =>
		wrapText(title, width, (text) => measure(text, size, PLAYLIST_TITLE.weight));
	let rows = titleRows(titleSize);
	while (rows.length > 1 && titleSize > PLAYLIST_TITLE.least) {
		titleSize -= 2;
		rows = titleRows(titleSize);
	}
	for (const row of atMost(rows, PLAYLIST_TITLE.maxLines, width, (text) =>
		measure(text, titleSize, PLAYLIST_TITLE.weight)
	)) {
		texts.push({
			text: row,
			x: left,
			y,
			size: titleSize,
			weight: PLAYLIST_TITLE.weight,
			color: COLORS.navy
		});
		y += titleSize * PLAYLIST_TITLE.lineHeight;
	}

	const footerY = placeFooter(
		left,
		card.playlist,
		COLORS.navy,
		[COLORS.navy, COLORS.teal, COLORS.mint],
		texts,
		rects
	);

	// The songs, between the title and the address
	if (card.covers.length > 0) {
		const top = y + 24;
		const room = footerY - 28 - top;
		const across = CARD.width - left;
		const grid = gridFor(card.covers.length, across, room, TILE.gap, TILE.aspect);
		const tileWidth = (across - TILE.gap * (grid.columns - 1)) / grid.columns;
		const gridHeight = grid.rows * grid.size + (grid.rows - 1) * TILE.gap;
		const gridTop = Math.round(top + (room - gridHeight) / 2);
		card.covers.forEach((src, index) => {
			const column = index % grid.columns;
			// whole units, so their edges are sharp and the last column ends at the picture's edge
			const x = Math.round(left + column * (tileWidth + TILE.gap));
			const right = Math.round(left + column * (tileWidth + TILE.gap) + tileWidth);
			const y = gridTop + Math.floor(index / grid.columns) * (grid.size + TILE.gap);
			const coverX = right - grid.size;
			rects.push({
				x,
				y,
				width: coverX - TILE.split - x,
				height: grid.size,
				color: card.colors[index]
			});
			pictures.push({ src, x: coverX, y, width: grid.size, height: grid.size });
		});
	}

	return { texts, rects, pictures };
}

/** The font for some text on the picture, as the canvas takes it */
export function fontFor(size: number, weight: number) {
	return `${weight} ${size}px ${FONT}`;
}

type Loaded = CanvasImageSource & { width: number; height: number };

/** Draws the picture, at its full size, with each image cropped square to fill its spot */
export function drawCard(
	ctx: CanvasRenderingContext2D,
	layout: CardLayout,
	images: Map<string, Loaded>
) {
	ctx.save();
	ctx.scale(CARD.scale, CARD.scale);
	for (const rect of layout.rects) {
		ctx.fillStyle = rect.color;
		ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
	}
	for (const picture of layout.pictures) {
		const image = images.get(picture.src);
		if (!image) {
			continue;
		}
		const side = Math.min(image.width, image.height);
		ctx.drawImage(
			image,
			(image.width - side) / 2,
			(image.height - side) / 2,
			side,
			side,
			picture.x,
			picture.y,
			picture.width,
			picture.height
		);
	}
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
 * Draws a picture onto a canvas (a new one, if not given), at the size it's
 * saved, once its fonts and images have loaded. Any images already drawn, by their
 * address, are used as they are. In the browser only.
 */
async function render(
	layout: (measure: Measure) => CardLayout,
	canvas = document.createElement('canvas'),
	drawn = new Map<string, Loaded>()
) {
	await Promise.all(
		[NUMBER, TITLE, DETAIL, ARTIST, FOOTER, EYEBROW, PLAYLIST_TITLE].map(({ weight }) =>
			document.fonts.load(fontFor(20, weight))
		)
	);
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
	const laidOut = layout(measure);
	const sources = [...new Set(laidOut.pictures.map((picture) => picture.src))];
	const loaded = await Promise.all(sources.map((src) => drawn.get(src) ?? loadImage(src)));
	drawCard(ctx, laidOut, new Map(sources.map((src, index) => [src, loaded[index]])));
	return canvas;
}

/** Draws a song's picture; see `render` */
export function renderCard(card: ShareCard, canvas?: HTMLCanvasElement) {
	return render((measure) => layoutCard(card, measure), canvas);
}

/** Draws a playlist's picture; see `render` */
export function renderPlaylistCard(
	card: PlaylistCard,
	canvas?: HTMLCanvasElement,
	drawn?: Map<string, HTMLCanvasElement>
) {
	return render((measure) => layoutPlaylistCard(card, measure), canvas, drawn);
}
