import { FADE_STEPS, FADE_TIME, LetterFader, fadeStep } from './letters';

function makeRange(node: Node, offset: number) {
	return { startContainer: node, startOffset: offset } as Range;
}

function makeHighlights() {
	return Array.from({ length: FADE_STEPS }, () => new Set<Range>());
}

/** Which shade each range is in, by index of highlight */
function shadeOf(highlights: Set<Range>[], range: Range) {
	return highlights.findIndex((highlight) => highlight.has(range)) + 1;
}

describe('fadeStep', () => {
	it('steps evenly from the first shade to the last over the fade', () => {
		expect(fadeStep(0)).toBe(1);
		expect(fadeStep(FADE_TIME / 2)).toBe(FADE_STEPS / 2 + 1);
		expect(fadeStep(FADE_TIME)).toBe(FADE_STEPS);
		expect(fadeStep(FADE_TIME * 10)).toBe(FADE_STEPS);
	});
});

describe('LetterFader', () => {
	const node = document.createTextNode('Hello');

	it('fades a letter through every shade, one at a time, and leaves it in the last', () => {
		const highlights = makeHighlights();
		const fader = new LetterFader(highlights);
		const letter = makeRange(node, 0);
		fader.add(letter);

		const shades = [shadeOf(highlights, letter)];
		for (let t = 0; t < FADE_TIME * 2; t += 1 / 60) {
			fader.tick(1 / 60);
			if (shades.at(-1) !== shadeOf(highlights, letter)) {
				shades.push(shadeOf(highlights, letter));
			}
		}

		expect(shades).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
		// Only ever in one shade at a time
		expect(highlights.filter((highlight) => highlight.has(letter))).toHaveLength(1);
	});

	it("doesn't colour the same letter twice", () => {
		const fader = new LetterFader(makeHighlights());

		expect(fader.add(makeRange(node, 1))).toBe(true);
		expect(fader.add(makeRange(node, 1))).toBe(false);
		expect(fader.add(makeRange(node, 2))).toBe(true);
	});

	it('can jump straight to the final colour', () => {
		const highlights = makeHighlights();
		const fader = new LetterFader(highlights);
		const letter = makeRange(node, 3);
		fader.add(letter);
		fader.finish();

		expect(shadeOf(highlights, letter)).toBe(FADE_STEPS);
	});
});
