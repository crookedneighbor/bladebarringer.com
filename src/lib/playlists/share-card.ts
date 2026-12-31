// The pictures that show when a page is shared. A song's has its number, name
// and artist, and its cover; a playlist's has its cover, year and title, and
// every song's cover. Laid out here without the DOM, so they can be tested,
// then drawn on a canvas in the browser.

import { playlistTitle, type Track } from './playlist';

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
};

/** What goes on a song's picture */
export function shareCardFor(
	track: Pick<Track, 'number' | 'name' | 'artist' | 'img'>,
	playlist: string
): ShareCard {
	return {
		version: CARD_VERSION,
		number: track.number,
		name: track.name,
		artist: track.artist,
		img: track.img,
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
};

/** What goes on a playlist's picture */
export function playlistCardFor(
	playlist: { slug: string; name: string; image: string },
	tracks: Pick<Track, 'number' | 'img'>[]
): PlaylistCard {
	return {
		version: CARD_VERSION,
		playlist: playlist.slug,
		name: playlist.name,
		img: playlist.image,
		covers: tracks.toSorted((a, b) => a.number - b.number).map((track) => track.img)
	};
}

/** The same for the same picture, so a saved picture can be checked against the playlist */
export function playlistCardKey(card: PlaylistCard) {
	return JSON.stringify([card.version, card.playlist, card.name, card.img, card.covers]);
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

const MARGIN = 64;
const COVER = { size: 470, shadow: 14 };
const GAP = 56;
const NUMBER = { size: 40, weight: 600 };
const TITLE = { size: 76, least: 48, weight: 600, lineHeight: 1.08, maxLines: 3 };
const ARTIST = { size: 34, weight: 500 };
const FOOTER = { size: 22, weight: 500, square: 12 };
const EYEBROW = { size: 22, weight: 600 };
const PLAYLIST_TITLE = { size: 56, least: 36, weight: 600, lineHeight: 1.08, maxLines: 2 };
const GRID = { gap: 8 };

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

/** The cover, square in the middle of the picture's height, with the site's offset shadow */
function placeCover(x: number, src: string, rects: Rect[], pictures: Picture[]) {
	const y = (CARD.height - COVER.size) / 2;
	rects.push({
		x: x + COVER.shadow,
		y: y + COVER.shadow,
		width: COVER.size,
		height: COVER.size,
		color: COLORS.teal
	});
	pictures.push({ src, x, y, width: COVER.size, height: COVER.size });
}

/** The address at the bottom, after the site's three squares; gives the top of the address */
function placeFooter(left: number, playlist: string, texts: Text[], rects: Rect[]) {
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
		text: `bladebarringer.com/playlists/${playlist}`,
		x: left + FOOTER.square * 3 + 14,
		y: footerY,
		size: FOOTER.size,
		weight: FOOTER.weight,
		color: COLORS.navy
	});
	return footerY;
}

/**
 * Where everything on the picture goes: the cover on the right, with the
 * site's offset shadow; on the left the number, the name (smaller, and over a
 * few lines, if it's long) and the artist, in the middle of the space above the
 * address at the bottom
 */
export function layoutCard(card: ShareCard, measure: Measure): CardLayout {
	const texts: Text[] = [];
	const rects: Rect[] = [
		{ x: 0, y: 0, width: CARD.width, height: CARD.height, color: COLORS.cream }
	];

	const pictures: Picture[] = [];
	const coverX = CARD.width - MARGIN - COVER.size;
	placeCover(coverX, card.img, rects, pictures);

	const left = MARGIN;
	const width = coverX - GAP - left;

	const footerY = placeFooter(left, card.playlist, texts, rects);

	let titleSize = TITLE.size;
	const titleRows = (size: number) =>
		wrapText(card.name, width, (text) => measure(text, size, TITLE.weight));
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

	const numberHeight = NUMBER.size * 1.2 + 14;
	const nameHeight = nameRows.length * titleSize * TITLE.lineHeight;
	const artistGap = 14;
	const height = numberHeight + nameHeight + artistGap + ARTIST.size;
	const top = (CARD.height - COVER.size) / 2;
	let y = top + (footerY - top - height) / 2;

	texts.push({
		text: `No. ${card.number}`,
		x: left,
		y,
		size: NUMBER.size,
		weight: NUMBER.weight,
		color: COLORS.teal
	});
	y += numberHeight;
	for (const row of nameRows) {
		texts.push({
			text: row,
			x: left,
			y,
			size: titleSize,
			weight: TITLE.weight,
			color: COLORS.navy
		});
		y += titleSize * TITLE.lineHeight;
	}
	y += artistGap;
	texts.push({
		text: ellipsize(`by ${card.artist}`, width, (text) =>
			measure(text, ARTIST.size, ARTIST.weight)
		),
		x: left,
		y,
		size: ARTIST.size,
		weight: ARTIST.weight,
		color: COLORS.teal
	});

	return { texts, rects, pictures };
}

/** The most columns and rows of `count` squares that fit `width` by `height`, with the biggest squares */
export function gridFor(count: number, width: number, height: number, gap: number) {
	let best = { columns: 1, rows: count, size: 0 };
	for (let columns = 1; columns <= count; columns++) {
		const rows = Math.ceil(count / columns);
		const size = Math.min(
			(width - gap * (columns - 1)) / columns,
			(height - gap * (rows - 1)) / rows
		);
		if (size > best.size) {
			best = { columns, rows, size: Math.floor(size) };
		}
	}
	return best;
}

/**
 * Where everything on a playlist's picture goes: its cover on the left, with
 * the site's offset shadow, as on its page; on the right the year and number
 * of songs, the title (smaller, and over two lines, if it's long), every
 * song's cover in as big a grid as fits, and the address at the bottom
 */
export function layoutPlaylistCard(card: PlaylistCard, measure: Measure): CardLayout {
	const texts: Text[] = [];
	const rects: Rect[] = [
		{ x: 0, y: 0, width: CARD.width, height: CARD.height, color: COLORS.cream }
	];
	const pictures: Picture[] = [];
	placeCover(MARGIN, card.img, rects, pictures);

	const left = MARGIN + COVER.size + GAP;
	const width = CARD.width - MARGIN - left;
	const { year, title } = playlistTitle(card.name);
	const songs = `${card.covers.length} ${card.covers.length === 1 ? 'song' : 'songs'}`;

	let y = MARGIN;
	texts.push({
		text: ellipsize(
			year ? `${year} · ${songs}`.toUpperCase() : songs.toUpperCase(),
			width,
			(text) => measure(text, EYEBROW.size, EYEBROW.weight)
		),
		x: left,
		y,
		size: EYEBROW.size,
		weight: EYEBROW.weight,
		color: COLORS.teal
	});
	y += EYEBROW.size * 1.2 + 14;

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

	const footerY = placeFooter(left, card.playlist, texts, rects);

	// The songs' covers, between the title and the address
	if (card.covers.length > 0) {
		const top = y + 24;
		const room = footerY - 28 - top;
		const grid = gridFor(card.covers.length, width, room, GRID.gap);
		const gridHeight = grid.rows * grid.size + (grid.rows - 1) * GRID.gap;
		const gridTop = top + (room - gridHeight) / 2;
		card.covers.forEach((src, index) => {
			pictures.push({
				src,
				x: left + (index % grid.columns) * (grid.size + GRID.gap),
				y: gridTop + Math.floor(index / grid.columns) * (grid.size + GRID.gap),
				width: grid.size,
				height: grid.size
			});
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
		[NUMBER, TITLE, ARTIST, FOOTER, EYEBROW, PLAYLIST_TITLE].map(({ weight }) =>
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
