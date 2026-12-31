// Draws generated playlist covers on a canvas, in the browser; see cover.ts for
// what the settings mean and where the lettering goes.

import {
	bringOut,
	COLORS,
	COVER_SIZE,
	layoutCover,
	settingsInUse,
	shuffled,
	split,
	type Cover,
	type CoverFont,
	type CoverSettings,
	type Lettering
} from './cover';

/** The Google Fonts stylesheet for the covers' fonts, for a page that draws them */
export const COVER_FONTS_URL =
	'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100,900;125,900&family=Inter+Tight:wght@600&display=swap';

const FONTS: Record<CoverFont, { css: (size: number) => string; tracking: number }> = {
	text: { css: (size) => `600 ${size}px 'Inter Tight', system-ui, sans-serif`, tracking: -0.035 },
	heavy: { css: (size) => `900 ${size}px Archivo, 'Arial Black', sans-serif`, tracking: -0.02 },
	wide: { css: (size) => `900 expanded ${size}px Archivo, 'Arial Black', sans-serif`, tracking: 0 }
};

/** The three inks that make every color when printed over each other */
const INKS = [
	[0, 160, 200],
	[240, 56, 107],
	[255, 196, 0]
];

type Context = CanvasRenderingContext2D;

function newCanvas(size: number) {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) throw new Error('this browser has no canvas');
	return { canvas, ctx };
}

const images = new Map<string, Promise<HTMLImageElement>>();

/** Artwork, loaded once and kept, since a cover is drawn again with every change */
function loadArtwork(src: string) {
	let loading = images.get(src);
	if (!loading) {
		const image = new Image();
		image.src = src;
		loading = image.decode().then(
			() => image,
			() => {
				images.delete(src);
				throw new Error(`${src} didn't load`);
			}
		);
		images.set(src, loading);
	}
	return loading;
}

/** One song's artwork, cropped square, over the whole canvas */
function drawArtwork(ctx: Context, image: HTMLImageElement, size: number) {
	const side = Math.min(image.width, image.height);
	const x = (image.width - side) / 2;
	const y = (image.height - side) / 2;
	ctx.drawImage(image, x, y, side, side, 0, 0, size, size);
}

/** Strips of each song's artwork, side by side, or one under another */
function drawStrips(ctx: Context, artwork: HTMLImageElement[], size: number, across: boolean) {
	artwork.forEach((image, index) => {
		const start = Math.round((index * size) / artwork.length);
		const thickness = Math.round(((index + 1) * size) / artwork.length) - start;
		ctx.save();
		ctx.beginPath();
		if (across) {
			ctx.rect(0, start, size, thickness);
		} else {
			ctx.rect(start, 0, thickness, size);
		}
		ctx.clip();
		drawArtwork(ctx, image, size);
		ctx.restore();
	});
}

/** The artwork, each over the last in the way the settings say */
function overlapArtwork(
	ctx: Context,
	artwork: HTMLImageElement[],
	{ overlap, amount }: CoverSettings,
	size: number
) {
	if (overlap === 'woven') {
		drawStrips(ctx, artwork, size, false);
		ctx.globalAlpha = amount / 100;
		drawStrips(ctx, artwork.toReversed(), size, true);
		ctx.globalAlpha = 1;
		return;
	}

	const last = Math.max(artwork.length - 1, 1);
	artwork.forEach((image, index) => {
		ctx.save();
		switch (overlap) {
			case 'stacked':
				ctx.globalAlpha = 1 / (index + 1);
				break;
			case 'turned': {
				const angle = (index / artwork.length) * (amount / 100) * 2 * Math.PI;
				// large enough that its corners still cover the cover's
				const scale = Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle));
				ctx.globalAlpha = 1 / (index + 1);
				ctx.translate(size / 2, size / 2);
				ctx.rotate(angle);
				ctx.scale(scale, scale);
				ctx.translate(-size / 2, -size / 2);
				break;
			}
			case 'shifted': {
				// the first also goes behind them all, for the corners they leave
				if (index === 0) drawArtwork(ctx, image, size);
				const shift = (index / last - 0.5) * (amount / 100) * size;
				ctx.globalAlpha = 0.3;
				ctx.translate(shift, shift);
				break;
			}
			case 'shrinking': {
				const scale = 1 - (index / last) * (amount / 100);
				ctx.globalAlpha = index === 0 ? 1 : 0.5;
				// toward the upper right, clear of a title at the bottom left
				ctx.translate(size * 0.68, size * 0.27);
				ctx.scale(scale, scale);
				ctx.translate(-size * 0.68, -size * 0.27);
				break;
			}
		}
		drawArtwork(ctx, image, size);
		ctx.restore();
	});
}

/** The artwork mirrored into quarters, or shrunk and tiled with every other one flipped */
function repeat(source: HTMLCanvasElement, pattern: CoverSettings['pattern'], size: number) {
	if (pattern === 'none') return source;
	const { canvas, ctx } = newCanvas(size);
	const count = pattern === 'mirrored' ? 2 : 4;
	// mirroring shows a quarter of the artwork full size; tiling shows all of it, small
	const from = pattern === 'mirrored' ? size / 2 : size;
	const tile = size / count;
	for (let row = 0; row < count; row++) {
		for (let column = 0; column < count; column++) {
			ctx.save();
			ctx.translate((column + (column % 2)) * tile, (row + (row % 2)) * tile);
			ctx.scale(column % 2 ? -1 : 1, row % 2 ? -1 : 1);
			ctx.drawImage(source, 0, 0, from, from, 0, 0, tile, tile);
			ctx.restore();
		}
	}
	return canvas;
}

/** Some songs' artwork overlapped into one picture, with its contrast and color brought out */
function blend(artwork: HTMLImageElement[], settings: CoverSettings, size: number) {
	const { canvas, ctx } = newCanvas(size);
	overlapArtwork(ctx, artwork, settings, size);
	const pixels = ctx.getImageData(0, 0, size, size);
	bringOut(pixels.data, settings);
	ctx.putImageData(pixels, 0, 0);
	return canvas;
}

/** A third of the songs in each ink, printed over each other */
function printInks(artwork: HTMLImageElement[], settings: CoverSettings, size: number) {
	const { canvas, ctx } = newCanvas(size);
	const printed = ctx.createImageData(size, size);
	printed.data.fill(255);
	// printing takes light away, so each ink needs more contrast to show
	const levels = { ...settings, saturation: 0, contrast: settings.contrast * 1.8 };
	split(artwork, INKS.length).forEach((group, index) => {
		const layer = blend(group, levels, size).getContext('2d')!.getImageData(0, 0, size, size);
		const ink = INKS[index];
		for (let at = 0; at < printed.data.length; at += 4) {
			const paper = Math.min(1, (layer.data[at] / 255) * 1.15);
			for (let channel = 0; channel < 3; channel++) {
				const full = 1 + (settings.saturation / 100) * (ink[channel] / 255 - 1);
				printed.data[at + channel] *= full + (1 - full) * paper;
			}
		}
	});
	ctx.putImageData(printed, 0, 0);
	return canvas;
}

function setFont(ctx: Context, font: CoverFont, size: number) {
	ctx.font = FONTS[font].css(size);
	ctx.letterSpacing = `${FONTS[font].tracking * size}px`;
}

/** Writes some lettering, or draws a line around it */
function letter(ctx: Context, lettering: Lettering, outline = 0) {
	ctx.save();
	setFont(ctx, lettering.font, lettering.size);
	ctx.translate(lettering.x, lettering.baseline);
	ctx.scale(lettering.stretch, 1);
	if (outline) {
		ctx.lineWidth = outline;
		ctx.lineJoin = 'round';
		ctx.strokeText(lettering.text, 0, 0);
	} else {
		ctx.fillText(lettering.text, 0, 0);
	}
	ctx.restore();
}

/** Artwork in the shape of some lettering, with nothing around it */
function fillLettering(artwork: HTMLCanvasElement, letterings: Lettering[], size: number) {
	const { canvas, ctx } = newCanvas(size);
	ctx.save();
	ctx.scale(size / COVER_SIZE, size / COVER_SIZE);
	for (const lettering of letterings) letter(ctx, lettering);
	ctx.restore();
	ctx.globalCompositeOperation = 'source-in';
	ctx.drawImage(artwork, 0, 0);
	return canvas;
}

/** Draws a cover on a new canvas, once its fonts and artwork have loaded */
export async function renderCover(cover: Cover, size: number) {
	const { border, borderWidth } = settingsInUse(cover.settings, cover.name);
	if (border === 'none') return renderInside(cover, size);

	// the cover's drawn smaller, inside the border, so it hides none of it
	const width = Math.max(1, Math.round((borderWidth / COVER_SIZE) * size));
	const inside = await renderInside(cover, size - 2 * width);
	const { canvas, ctx } = newCanvas(size);
	ctx.fillStyle = COLORS[border];
	ctx.fillRect(0, 0, size, size);
	ctx.drawImage(inside, width, width);
	return canvas;
}

/** Draws everything inside a cover's border */
async function renderInside(cover: Cover, size: number) {
	if (cover.artwork.length === 0) throw new Error('the playlist has no songs');
	const settings = settingsInUse(cover.settings, cover.name);
	const [loaded] = await Promise.all([
		Promise.all(cover.artwork.map(loadArtwork)),
		...Object.values(FONTS).map(({ css }) => document.fonts.load(css(20)))
	]);
	const artwork = shuffled(loaded, settings.shuffle);

	const { canvas, ctx } = newCanvas(size);
	const layout = layoutCover(cover.name, settings, (text, fontSize, font) => {
		setFont(ctx, font, fontSize);
		return ctx.measureText(text).width;
	});
	const picture = (songs: HTMLImageElement[]) =>
		repeat(
			settings.grouping === 'inks'
				? printInks(songs, settings, size)
				: blend(songs, settings, size),
			settings.pattern,
			size
		);

	ctx.fillStyle = COLORS[settings.background];
	ctx.fillRect(0, 0, size, size);

	if (layout.filled.length === 0) {
		ctx.drawImage(picture(artwork), 0, 0);
	} else {
		// a picture for each digit, or one across them all
		const groups =
			settings.grouping === 'digits' ? split(artwork, layout.filled.length).map(picture) : [];
		const shared = groups.length ? undefined : picture(artwork);
		if (settings.overlapDigits) {
			// see-through where they cross: darker over a light background, lighter over a dark one
			const light = settings.background === 'cream' || settings.background === 'mint';
			ctx.globalCompositeOperation = light ? 'multiply' : 'screen';
			layout.filled.forEach((digit, index) => {
				ctx.drawImage(fillLettering(shared ?? groups[index], [digit], size), 0, 0);
			});
			ctx.globalCompositeOperation = 'source-over';
		} else if (shared) {
			ctx.drawImage(fillLettering(shared, layout.filled, size), 0, 0);
		} else {
			layout.filled.forEach((digit, index) => {
				ctx.drawImage(fillLettering(groups[index], [digit], size), 0, 0);
			});
		}
	}

	ctx.save();
	ctx.scale(size / COVER_SIZE, size / COVER_SIZE);
	if (settings.outline) {
		const light = settings.background === 'cream' || settings.background === 'mint';
		ctx.strokeStyle = light ? COLORS.navy : COLORS.cream;
		for (const lettering of layout.filled) letter(ctx, lettering, 7);
	}
	ctx.fillStyle = COLORS[settings.background];
	for (const block of layout.blocks) {
		// half a unit over, so there's no seam between blocks
		ctx.fillRect(block.x, block.y, block.width, block.height + 0.5);
	}
	for (const text of layout.texts) {
		ctx.fillStyle = text.color;
		letter(ctx, text);
	}
	ctx.restore();
	return canvas;
}
