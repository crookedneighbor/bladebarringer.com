// Turns link underlines on the page into ledges characters can land on.
// Mark a link with `data-ledge` to make its underline a ledge.

import type { Ledge } from './character';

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
