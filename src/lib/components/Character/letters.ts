// Finding the letter under a point on the page, so the cloud can rain on it

type CaretDocument = Document & {
	caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
	caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

/** The text position nearest a point, in whichever way this browser offers */
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
	const doc = document as CaretDocument;
	if (doc.caretPositionFromPoint) {
		const position = doc.caretPositionFromPoint(x, y);
		return position && { node: position.offsetNode, offset: position.offset };
	}
	const range = doc.caretRangeFromPoint?.(x, y);
	return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

function contains(rect: DOMRect, x: number, y: number) {
	return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * The letter (not a space) right at a point inside `root`, if there is one.
 * The nearest caret can sit on either side of the letter, or near a letter
 * that isn't actually under the point, so check the letter really is there.
 */
export function letterAt(root: Element, x: number, y: number): Range | null {
	const caret = caretAt(x, y);
	if (!caret || caret.node.nodeType !== Node.TEXT_NODE || !root.contains(caret.node)) {
		return null;
	}
	const text = caret.node.textContent ?? '';
	for (const offset of [caret.offset, caret.offset - 1]) {
		if (offset < 0 || offset >= text.length || !/\S/.test(text[offset])) {
			continue;
		}
		const range = document.createRange();
		range.setStart(caret.node, offset);
		range.setEnd(caret.node, offset + 1);
		if (contains(range.getBoundingClientRect(), x, y)) {
			return range;
		}
	}
	return null;
}

/**
 * The first letter straight down from `top` to `bottom` at `x` that's wholly
 * below `top`, if any. Letters the line at `top` cuts through are skipped.
 */
export function letterBelow(
	root: Element,
	x: number,
	top: number,
	bottom: number,
	stride = 4
): Range | null {
	for (let y = top; y <= bottom; y += stride) {
		const letter = letterAt(root, x, y);
		if (letter && letter.getBoundingClientRect().top >= top) {
			return letter;
		}
	}
	return null;
}

/** The first letter straight up from `bottom` to `top` at `x`, if any */
export function letterAbove(
	root: Element,
	x: number,
	bottom: number,
	top: number,
	stride = 4
): Range | null {
	for (let y = bottom; y >= top; y -= stride) {
		const letter = letterAt(root, x, y);
		if (letter) {
			return letter;
		}
	}
	return null;
}

/** How many shades a letter steps through on its way to its new colour */
export const FADE_STEPS = 8;
/** How long the whole fade takes, in seconds */
export const FADE_TIME = 2.4;

/** Which shade a letter that started fading `age` seconds ago is on, from 1 to FADE_STEPS */
export function fadeStep(age: number) {
	return Math.min(FADE_STEPS, Math.floor((age / FADE_TIME) * FADE_STEPS) + 1);
}

/** The parts of a CSS Highlight the fader uses, so it can be tested without one */
type HighlightLike = { add(range: Range): unknown; delete(range: Range): unknown };

/**
 * Fades letters into a new colour. CSS can't transition a highlight's
 * colour, so each letter steps through FADE_STEPS highlights, one shade
 * each, from `highlights[0]` to the last, which it stays in.
 */
export class LetterFader {
	#highlights: HighlightLike[];
	#fading: { range: Range; age: number; step: number }[] = [];
	/** Letters already coloured or on their way, by text node and offset */
	#seen = new WeakMap<Node, Set<number>>();

	constructor(highlights: HighlightLike[]) {
		this.#highlights = highlights;
	}

	/** Start fading a letter, unless it's already been coloured */
	add(range: Range) {
		const offsets = this.#seen.get(range.startContainer) ?? new Set<number>();
		if (offsets.has(range.startOffset)) {
			return false;
		}
		offsets.add(range.startOffset);
		this.#seen.set(range.startContainer, offsets);
		this.#highlights[0].add(range);
		this.#fading.push({ range, age: 0, step: 1 });
		return true;
	}

	/** Move each fading letter on by `dt` seconds */
	tick(dt: number) {
		for (const letter of this.#fading) {
			letter.age += dt;
			this.#moveTo(letter, fadeStep(letter.age));
		}
		this.#fading = this.#fading.filter((letter) => letter.step < FADE_STEPS);
	}

	/** Jump every fading letter to its final colour */
	finish() {
		for (const letter of this.#fading) {
			this.#moveTo(letter, FADE_STEPS);
		}
		this.#fading = [];
	}

	#moveTo(letter: { range: Range; step: number }, step: number) {
		if (step !== letter.step) {
			this.#highlights[letter.step - 1].delete(letter.range);
			this.#highlights[step - 1].add(letter.range);
			letter.step = step;
		}
	}
}
