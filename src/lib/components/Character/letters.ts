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

/**
 * Every letter in `root` that something falling between `left` and `right`
 * on the screen, from `top` down to `bottom`, lands on first: the letters
 * on the highest line it reaches, looking every `step` pixels across
 */
export function lettersBelow(
	root: Element,
	left: number,
	right: number,
	top: number,
	bottom: number,
	step = 6
): Range[] {
	const found: { letter: Range; rect: DOMRect }[] = [];
	for (let x = left; x <= right; x += step) {
		const letter = letterBelow(root, x, top, bottom);
		if (letter && !found.some((each) => sameSpot(each.letter, letter))) {
			found.push({ letter, rect: letter.getBoundingClientRect() });
		}
	}
	const highest = Math.min(...found.map(({ rect }) => rect.top));
	// The rain stops on the highest line, so not on anything on a line below it
	return found
		.filter(({ rect }) => rect.top < highest + rect.height / 2)
		.map(({ letter }) => letter);
}

/** Whether two ranges start at the same place: the same letter */
function sameSpot(a: Range, b: Range) {
	return a.startContainer === b.startContainer && a.startOffset === b.startOffset;
}

/** The text in `root`, in reading order */
function textsIn(root: Element): Text[] {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const texts: Text[] = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		texts.push(node as Text);
	}
	return texts;
}

/**
 * A name for a letter in `root` that's the same for every range over it:
 * which of the text's pieces it's in, and where
 */
export function letterKey(root: Element, letter: Range): string | null {
	const index = textsIn(root).indexOf(letter.startContainer as Text);
	return index === -1 ? null : `${index}:${letter.startOffset}`;
}

/** The names of every letter in `root`, leaving out white space */
export function letterKeys(root: Element): string[] {
	return textsIn(root).flatMap((text, index) =>
		text.data.split('').flatMap((char, offset) => (/\s/.test(char) ? [] : [`${index}:${offset}`]))
	);
}

/** Each letter of a word in order, as a range over it, leaving out white space */
export function lettersIn(word: Element): Range[] {
	return textsIn(word).flatMap((text) =>
		text.data.split('').flatMap((char, offset) => {
			if (/\s/.test(char)) {
				return [];
			}
			const letter = document.createRange();
			letter.setStart(text, offset);
			letter.setEnd(text, offset + 1);
			return [letter];
		})
	);
}

/**
 * What a word says now: its letters in order, leaving out any that are out
 * of it, such as ones lifted out leaving an empty spot
 */
export function wordReads(word: Element, isOut: (letter: Range) => boolean): string {
	return lettersIn(word)
		.filter((letter) => !isOut(letter))
		.map((letter) => letter.toString())
		.join('');
}

/**
 * Change the letter a range is over to `char`, in place. Every range over the
 * text, this one included, stays over the same letter: replacing it outright
 * would leave a range over it empty, so the new letter goes in first.
 */
export function replaceLetter(letter: Range, char: string) {
	const text = letter.startContainer as Text;
	const start = letter.startOffset;
	const length = letter.endOffset - start;
	text.insertData(start, char);
	text.deleteData(start + char.length, length);
}

/**
 * The element marked `data-pick` around a letter, if it can be picked up.
 * Those letters are solid from below, so bonking one picks it up; every other
 * letter lets characters jump straight through. Mark a letter, a word or a
 * phrase, in a link or not:
 *
 *     <span data-pick>Magic</span>
 */
export function pickMarkOf(letter: Range): HTMLElement | null {
	return letter.startContainer.parentElement?.closest<HTMLElement>('[data-pick]') ?? null;
}

/** How many shades a letter steps through on its way to its new colour */
export const FADE_STEPS = 8;
/** How long the whole fade takes, in seconds */
export const FADE_TIME = 2.4;

/**
 * How long a letter that can be bonked waits between the little twitches
 * that show the rain's found it, in seconds: long enough to stay subtle
 */
export const TWITCH_GAP = { min: 6, max: 12 };

/** How long until a found letter's next twitch, given a random number from 0 to 1 */
export function twitchWait(random: number) {
	return TWITCH_GAP.min + random * (TWITCH_GAP.max - TWITCH_GAP.min);
}

/** How long until a letter just found twitches first: soon after it's done fading, so it's noticed */
export function firstTwitchWait(random: number) {
	return FADE_TIME + random * 2;
}

/** How far behind the letter before it each letter in a word twitches, in seconds, so it runs along the word */
export const TWITCH_STAGGER = 0.09;

/**
 * Which letters of a word twitching in a wave start between `from` and `to`
 * seconds into it, by their place in the word
 */
export function twitchesDue(from: number, to: number, count: number) {
	return Array.from({ length: count }, (_, index) => index).filter((index) => {
		const start = index * TWITCH_STAGGER;
		return start >= from && start < to;
	});
}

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
	/** The shade of each letter coloured or on its way, by text node and offset */
	#shades = new WeakMap<Node, Map<number, number>>();

	constructor(highlights: HighlightLike[]) {
		this.#highlights = highlights;
	}

	/** Start fading a letter, unless it's already been coloured */
	add(range: Range) {
		const shades = this.#shades.get(range.startContainer) ?? new Map<number, number>();
		if (shades.has(range.startOffset)) {
			return false;
		}
		shades.set(range.startOffset, 1);
		this.#shades.set(range.startContainer, shades);
		this.#highlights[0].add(range);
		this.#fading.push({ range, age: 0, step: 1 });
		return true;
	}

	/** Which shade a letter is on, from 1 to FADE_STEPS, or 0 if it hasn't been coloured */
	shadeOf(range: Range) {
		return this.#shades.get(range.startContainer)?.get(range.startOffset) ?? 0;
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
			this.#shades.get(letter.range.startContainer)?.set(letter.range.startOffset, step);
		}
	}
}
