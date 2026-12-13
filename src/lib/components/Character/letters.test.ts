import {
	FADE_STEPS,
	FADE_TIME,
	LetterFader,
	fadeStep,
	firstTwitchWait,
	TWITCH_GAP,
	TWITCH_STAGGER,
	twitchesDue,
	twitchWait,
	letterKey,
	letterKeys,
	pickMarkOf,
	replaceLetter,
	lettersIn,
	wordReads
} from './letters';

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

describe('naming letters', () => {
	it('names every letter, through links and marks, leaving out spaces', () => {
		const root = document.createElement('h1');
		root.innerHTML = 'Hi <a>yo</a>!';

		expect(letterKeys(root)).toEqual(['0:0', '0:1', '1:0', '1:1', '2:0']);
	});

	it('gives a letter the same name whichever range is over it', () => {
		const root = document.createElement('h1');
		root.innerHTML = 'Hi <a>yo</a>!';
		const link = root.querySelector('a')!.firstChild!;
		const range = document.createRange();
		range.setStart(link, 1);
		range.setEnd(link, 2);

		expect(letterKey(root, range)).toBe('1:1');
		expect(letterKey(document.createElement('p'), range)).toBeNull();
	});
});

describe('replacing a letter', () => {
	function rangeOver(node: Node, offset: number) {
		const range = document.createRange();
		range.setStart(node, offset);
		range.setEnd(node, offset + 1);
		return range;
	}

	it('changes the letter, and every range stays over the same letter', () => {
		const word = document.createElement('span');
		word.textContent = 'Blade';
		const text = word.firstChild!;
		const [b, l, a, d] = [0, 1, 2, 3].map((offset) => rangeOver(text, offset));

		replaceLetter(l, 'x');

		expect(word.textContent).toBe('Bxade');
		expect([b, l, a, d].map((range) => range.toString())).toEqual(['B', 'x', 'a', 'd']);
	});
});

describe('what a word reads', () => {
	it('reads its letters in order, leaving out empty spots and white space', () => {
		const word = document.createElement('span');
		word.textContent = 'Un do';
		const text = word.firstChild!;
		const out = (letter: Range) => letter.startContainer === text && letter.startOffset === 3;

		expect(wordReads(word, () => false)).toBe('Undo');
		expect(wordReads(word, out)).toBe('Uno');
	});

	it('gives each letter as a range, across the texts inside it', () => {
		const word = document.createElement('span');
		word.innerHTML = 'St <b>ar</b>';

		expect(lettersIn(word).map((letter) => letter.toString())).toEqual(['S', 't', 'a', 'r']);
	});
});

describe('pick marks', () => {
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

	it('lets the letters inside a data-pick be picked up', () => {
		const root = heading('for <span data-pick>Magic</span> players');

		expect(pickMarkOf(letterIn(root, 2, 'span'))).toBe(root.querySelector('span'));
	});

	it('leaves every other letter for characters to jump through', () => {
		const root = heading('for <span data-pick>Magic</span> players');

		expect(pickMarkOf(letterIn(root, 1))).toBeNull();
	});

	it('marks a whole phrase, words inside it included', () => {
		const root = heading('<span data-pick>far too <b>many</b></span>');

		expect(pickMarkOf(letterIn(root, 0, 'b'))).toBe(root.querySelector('span'));
	});

	it('marks letters in links too', () => {
		const root = heading('<a href="#" data-ledge><span data-pick>Scryfall</span></a>');

		expect(pickMarkOf(letterIn(root, 1, 'span'))).not.toBeNull();
	});
});

describe('twitching found letters', () => {
	it('waits between the shortest and longest gap', () => {
		expect(twitchWait(0)).toBe(TWITCH_GAP.min);
		expect(twitchWait(1)).toBe(TWITCH_GAP.max);
		expect(twitchWait(0.5)).toBeGreaterThan(TWITCH_GAP.min);
		expect(twitchWait(0.5)).toBeLessThan(TWITCH_GAP.max);
	});

	it('twitches first only once the letter has faded to its new colour', () => {
		expect(firstTwitchWait(0)).toBe(FADE_TIME);
		expect(firstTwitchWait(1)).toBeLessThan(TWITCH_GAP.min);
	});

	it('runs along a word, one letter after another', () => {
		expect(twitchesDue(0, 0.01, 4)).toEqual([0]);
		expect(twitchesDue(0.01, TWITCH_STAGGER + 0.01, 4)).toEqual([1]);
		// A long frame catches up on every letter it passed
		expect(twitchesDue(0.01, 1, 4)).toEqual([1, 2, 3]);
		expect(twitchesDue(1, 2, 4)).toEqual([]);
	});
});
