// Turns link underlines on the page into ledges characters can land on.
// Mark a link with `data-ledge` to make its underline a ledge.

import type { Ledge } from './character';
import type { Wall } from './climb';

export type UnderlineBox = {
	/** Left and right of one line of the link, in page pixels */
	left: number;
	right: number;
	/** Top of the underline, in page pixels */
	top: number;
};

export type Track = {
	/** Left edge of the strip characters walk along, in page pixels */
	left: number;
	/** Where a character's feet are when standing on the grass, in page pixels */
	ground: number;
};

/**
 * Where a character can stand on an underline. `size` is the sprite's width,
 * so it's over the ledge whenever its middle is; `sink` lowers it into the
 * underline the same way it sits a little into the grass.
 */
export function ledgeFor(underline: UnderlineBox, track: Track, size: number, sink: number): Ledge {
	return {
		left: underline.left - track.left - size / 2,
		right: underline.right - track.left - size / 2,
		height: track.ground - (underline.top + sink)
	};
}

let canvas: HTMLCanvasElement | undefined;

/** How far below the baseline a line of this text's box reaches */
function descentOf(style: CSSStyleDeclaration) {
	const fontSize = parseFloat(style.fontSize);
	canvas ??= document.createElement('canvas');
	const context = canvas.getContext('2d');
	if (!context) {
		// A typical descent, close enough if the canvas isn't available
		return fontSize * 0.25;
	}
	context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	return context.measureText('x').fontBoundingBoxDescent;
}

/** The underline under each line of a link (a link can wrap onto several lines) */
function underlinesOf(link: HTMLElement): UnderlineBox[] {
	const style = getComputedStyle(link);
	// An inline box runs from the font's ascent above the baseline to its
	// descent below, so the baseline is the descent up from the box's bottom
	const descent = descentOf(style);
	const offset = parseFloat(style.textUnderlineOffset) || 0;
	return Array.from(link.getClientRects(), (rect) => ({
		left: rect.left,
		right: rect.right,
		top: rect.bottom - descent + offset
	}));
}

/** Measure every `data-ledge` link's underline as a ledge for a character on `track` */
export function measureLedges(trackElement: HTMLElement, size: number, sink: number): Ledge[] {
	const trackRect = trackElement.getBoundingClientRect();
	const track = { left: trackRect.left, ground: trackRect.bottom };
	const links = document.querySelectorAll<HTMLElement>('[data-ledge]');
	return Array.from(links).flatMap((link) =>
		underlinesOf(link).map((underline) => ledgeFor(underline, track, size, sink))
	);
}

/** A letter that can be picked up, as a block to stand on: a ledge across its top */
export type Block = Ledge & { letter: Range };

/**
 * Every letter (not space) in `root` as a wall for a character on `track` to
 * climb, `size` wide: from the letter's foot, on its line's baseline, up to
 * the height of a lowercase letter, as its blocks are. Not any `gone`.
 */
export function measureWalls(
	root: Element,
	trackElement: HTMLElement,
	size: number,
	gone: (letter: Range) => boolean
): Wall[] {
	const trackRect = trackElement.getBoundingClientRect();
	const track = { left: trackRect.left, ground: trackRect.bottom };
	const walls: Wall[] = [];
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const text = node.textContent ?? '';
		if (!/\S/.test(text) || !node.parentElement) {
			continue;
		}
		const { descent, xHeight } = metricsOf(getComputedStyle(node.parentElement));
		for (let offset = 0; offset < text.length; offset++) {
			if (!/\S/.test(text[offset])) {
				continue;
			}
			const letter = document.createRange();
			letter.setStart(node, offset);
			letter.setEnd(node, offset + 1);
			if (gone(letter)) {
				continue;
			}
			const rect = letter.getBoundingClientRect();
			const top = blockTop(rect.bottom, descent, xHeight);
			walls.push({
				...ledgeFor({ left: rect.left, right: rect.right, top }, track, size, 0),
				bottom: track.ground - (rect.bottom - descent)
			});
		}
	}
	return walls;
}

/**
 * The top of a block, in page pixels: the height of a lowercase letter above
 * the baseline, so characters stand on top of the letters rather than above
 * the tallest ones. `bottom` is the bottom of the letter's box.
 */
export function blockTop(bottom: number, descent: number, xHeight: number) {
	return bottom - descent - xHeight;
}

/** How far below the baseline a line's box reaches, and how tall a lowercase x is */
function metricsOf(style: CSSStyleDeclaration) {
	const fontSize = parseFloat(style.fontSize);
	canvas ??= document.createElement('canvas');
	const context = canvas.getContext('2d');
	if (!context) {
		return { descent: fontSize * 0.25, xHeight: fontSize * 0.5 };
	}
	context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	const x = context.measureText('x');
	return { descent: x.fontBoundingBoxDescent, xHeight: x.actualBoundingBoxAscent };
}

/**
 * Every letter (not space) inside a `data-pick` in `root` as a block for a
 * character on `track`, leaving out any `gone` (picked up, so it's a gap)
 */
export function measureBlocks(
	root: Element,
	trackElement: HTMLElement,
	size: number,
	gone: (letter: Range) => boolean
): Block[] {
	const trackRect = trackElement.getBoundingClientRect();
	const track = { left: trackRect.left, ground: trackRect.bottom };
	const blocks: Block[] = [];
	for (const mark of root.querySelectorAll('[data-pick]')) {
		const walker = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node.textContent ?? '';
			const { descent, xHeight } = metricsOf(getComputedStyle(node.parentElement ?? mark));
			for (let offset = 0; offset < text.length; offset++) {
				if (!/\S/.test(text[offset])) {
					continue;
				}
				const letter = document.createRange();
				letter.setStart(node, offset);
				letter.setEnd(node, offset + 1);
				if (gone(letter)) {
					continue;
				}
				const rect = letter.getBoundingClientRect();
				const top = blockTop(rect.bottom, descent, xHeight);
				blocks.push({
					...ledgeFor({ left: rect.left, right: rect.right, top }, track, size, 0),
					letter
				});
			}
		}
	}
	return blocks;
}
