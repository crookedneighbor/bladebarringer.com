import { FADE_STEPS, FADE_TIME, LetterFader, fadeStep, talkMarkOf, talkMarksIn } from './letters';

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

	it("knows each letter's shade", () => {
		const fader = new LetterFader(makeHighlights());
		const letter = makeRange(node, 4);

		expect(fader.shadeOf(letter)).toBe(0);
		fader.add(letter);
		expect(fader.shadeOf(makeRange(node, 4))).toBe(1);
		fader.tick(FADE_TIME);
		expect(fader.shadeOf(makeRange(node, 4))).toBe(FADE_STEPS);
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

describe('talk marks', () => {
	function heading(html: string) {
		const root = document.createElement('h1');
		root.innerHTML = html;
		return root;
	}

	/** The letter at `offset` in the first text inside `selector`, or the heading's own first text */
	function letterIn(root: Element, offset: number, selector?: string) {
		const text = (selector ? root.querySelector(selector) : root)!.firstChild!;
		const range = document.createRange();
		range.setStart(text, offset);
		range.setEnd(text, offset + 1);
		return range;
	}

	it('makes the letters inside a data-talk solid', () => {
		const root = heading('for <span data-talk="magic">Magic</span> players');

		expect(talkMarkOf(letterIn(root, 2, 'span'))?.dataset.talk).toBe('magic');
	});

	it('leaves every other letter for characters to jump through', () => {
		const root = heading('for <span data-talk="magic">Magic</span> players');

		expect(talkMarkOf(letterIn(root, 1))).toBeNull();
	});

	it('marks a whole phrase, words inside it included', () => {
		const root = heading('<span data-talk="many">far too <b>many</b></span>');

		expect(talkMarkOf(letterIn(root, 0, 'b'))?.dataset.talk).toBe('many');
	});

	it('lets characters jump up through links, even marked ones', () => {
		const root = heading('<a href="#" data-ledge><span data-talk="scry">Scryfall</span></a>');

		expect(talkMarkOf(letterIn(root, 1, 'span'))).toBeNull();
	});

	it('lists every mark, noting any in a link', () => {
		const root = heading(
			'<span data-talk="magic">Magic</span> <a href="#" data-ledge><span data-talk="scry">S</span></a>'
		);

		expect(talkMarksIn(root)).toEqual([
			{ id: 'magic', inLink: false },
			{ id: 'scry', inLink: true }
		]);
	});
});
