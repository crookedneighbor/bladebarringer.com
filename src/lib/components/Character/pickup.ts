// Letters lifted out of the text: carried over a character's head, dropped on
// the floor, picked up again, or put back where they came from. Kept free of
// the DOM like the characters' other logic: `L` is whatever marks where a
// letter came from (a Range on the page).

import { isOver, type Ledge } from './character';

export type LooseLetter<L> = {
	id: number;
	/** Where in the text it came from, so it can be put back */
	letter: L;
	text: string;
	/** Whose head it's on, or null once it's been dropped */
	holder: number | null;
	/** The middle of the letter, in pixels from the left of the strip */
	x: number;
	/** The bottom of the letter, in pixels above the grass like a character's `y` */
	y: number;
	vy: number;
	/** Where a dropped letter comes to rest */
	floor: number;
};

/** How fast a dropped letter falls, in pixels per second squared */
const LETTER_GRAVITY = 1600;

/** The letter someone is carrying, if any */
export function heldBy<L>(letters: LooseLetter<L>[], holder: number) {
	return letters.find((letter) => letter.holder === holder);
}

/**
 * The underline or grass a letter dropped by someone at `x` (a sprite's left
 * edge, like a ledge's range) and `y` lands on: the highest one at or below them
 */
export function floorBelow(ledges: Ledge[], x: number, y: number) {
	const below = ledges.filter((ledge) => isOver(ledge, x) && ledge.height <= y + 0.5);
	return Math.max(0, ...below.map((ledge) => ledge.height));
}

/** Lift a letter onto someone's head */
export function pickUp<L>(letter: LooseLetter<L>, holder: number): LooseLetter<L> {
	return { ...letter, holder, vy: 0 };
}

/** Let go of a letter, to fall to `floor` */
export function dropLetter<L>(letter: LooseLetter<L>, floor: number): LooseLetter<L> {
	return { ...letter, holder: null, vy: 0, floor };
}

/** Carried letters ride on their holder's head; dropped ones fall to their floor */
export function moveLetters<L>(
	letters: LooseLetter<L>[],
	headOf: (holder: number) => { x: number; y: number } | null,
	dt: number
): LooseLetter<L>[] {
	return letters.map((letter) => {
		if (letter.holder !== null) {
			const head = headOf(letter.holder);
			return head ? { ...letter, x: head.x, y: head.y } : letter;
		}
		if (letter.y <= letter.floor) {
			return letter.y === letter.floor && letter.vy === 0
				? letter
				: { ...letter, y: letter.floor, vy: 0 };
		}
		const vy = letter.vy - LETTER_GRAVITY * dt;
		const y = Math.max(letter.floor, letter.y + ((letter.vy + vy) / 2) * dt);
		return { ...letter, y, vy: y === letter.floor ? 0 : vy };
	});
}

/** How big a letter's ink is, in pixels */
export type Ink = { width: number; height: number };

/** A dropped letter as a ledge across its top, by the letter's id */
export type LetterLedge = Ledge & { id: number };

/**
 * Ledges across the tops of the letters lying on the floor, for a sprite
 * `size` wide, so characters can stand on them. `inkOf` gives each one's size.
 */
export function restingLedges<L>(
	letters: LooseLetter<L>[],
	inkOf: (id: number) => Ink | undefined,
	size: number
): LetterLedge[] {
	return letters.flatMap((letter) => {
		const ink = inkOf(letter.id);
		if (letter.holder !== null || letter.y !== letter.floor || !ink) {
			return [];
		}
		const left = letter.x - ink.width / 2 - size / 2;
		return [{ id: letter.id, left, right: left + ink.width, height: letter.floor + ink.height }];
	});
}

/**
 * Which of `words` the letters lying on the floor spell out, left to right
 * on the same floor with no more than `gap` pixels between their middles.
 * Spaces in a word needn't be spelled, and capitals don't matter.
 */
export function spelledWords<L>(letters: LooseLetter<L>[], words: string[], gap: number): string[] {
	const lying = letters
		.filter((letter) => letter.holder === null && letter.y === letter.floor)
		.sort((a, b) => a.x - b.x);
	// Runs of letters side by side on one floor
	const rows: string[] = [];
	const floors = [...new Set(lying.map((letter) => letter.floor))];
	for (const floor of floors) {
		let row = '';
		let last: number | null = null;
		for (const letter of lying.filter((other) => other.floor === floor)) {
			if (last !== null && letter.x - last > gap) {
				rows.push(row);
				row = '';
			}
			row += letter.text;
			last = letter.x;
		}
		rows.push(row);
	}
	const spelled = (word: string) => word.replace(/\s/g, '').toLowerCase();
	return words.filter((word) =>
		rows.some((row) => row.toLowerCase().includes(spelled(word)) && spelled(word).length > 0)
	);
}
