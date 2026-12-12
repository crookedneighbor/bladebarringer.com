import {
	advance,
	allDialogue,
	openTalkDialogue,
	talkDialogueFor,
	talkIds,
	talkProblems,
	currentLine,
	dialogueFor,
	finishTyping,
	isTyped,
	openDialogue,
	typeOut,
	typedText,
	type Dialogue
} from './dialogue';

function makeDialogue(texts: string[]): Dialogue {
	return {
		...openDialogue(0, 1, 'Uno', 'Pikuniku'),
		lines: texts.map((text, i) => ({ speaker: i % 2 === 0 ? 'Uno' : 'Pikuniku', text }))
	};
}

describe('the dialogue', () => {
	it('has its own lines for each pair', () => {
		const all = allDialogue();
		const texts = all.map(({ lines }) => lines.map((line) => line.text).join('\n'));

		expect(all).toHaveLength(6);
		expect(new Set(texts).size).toBe(all.length);
	});

	it('only has lines said by one of the two talking', () => {
		for (const { starter, listener, lines } of allDialogue()) {
			for (const line of lines) {
				expect([starter, listener]).toContain(line.speaker);
			}
		}
	});

	it('goes back and forth', () => {
		const speakers = dialogueFor('Uno', 'Pikuniku').map((line) => line.speaker);

		expect(speakers).toEqual(['Uno', 'Pikuniku']);
	});

	it('stands in for pairs with nothing written yet', () => {
		expect(dialogueFor('Someone', 'Else')).toEqual([
			{ speaker: 'Someone', text: 'Someone talking to Else' }
		]);
	});

	it('can be given its own lines', () => {
		const custom = { A: { B: [{ speaker: 'B', text: 'Hi' }] } };

		expect(dialogueFor('A', 'B', custom)).toEqual([{ speaker: 'B', text: 'Hi' }]);
	});
});

describe('typing out', () => {
	it('starts with nothing showing, but room for the whole line', () => {
		expect(typedText(makeDialogue(['Hello']))).toEqual({ shown: '', hidden: 'Hello' });
	});

	it('types out letter by letter', () => {
		const dialogue = typeOut(makeDialogue(['Hello there']), 0.1);

		expect(typedText(dialogue)).toEqual({ shown: 'Hell', hidden: 'o there' });
		expect(isTyped(dialogue)).toBe(false);
	});

	it('stops at the end of the line', () => {
		let dialogue = makeDialogue(['Hi']);
		for (let i = 0; i < 100; i++) {
			dialogue = typeOut(dialogue, 0.1);
		}

		expect(typedText(dialogue)).toEqual({ shown: 'Hi', hidden: '' });
		expect(isTyped(dialogue)).toBe(true);
	});

	it('counts an emoji as one letter', () => {
		const dialogue = typeOut(makeDialogue(['🌧️ ok']), 0.025);

		expect(typedText(dialogue).shown).toBe('🌧');
	});
});

describe('advance', () => {
	it('finishes the line first if it is still typing', () => {
		const dialogue = advance(makeDialogue(['Hello', 'Bye']));

		expect(dialogue).toMatchObject({ page: 0 });
		expect(dialogue && isTyped(dialogue)).toBe(true);
	});

	it('then turns to the next line, typing it from the start', () => {
		const dialogue = advance(finishTyping(makeDialogue(['Hello', 'Bye'])));

		expect(dialogue).toMatchObject({ page: 1, typed: 0 });
		expect(dialogue && currentLine(dialogue).speaker).toBe('Pikuniku');
	});

	it('closes after the last line', () => {
		const last = finishTyping({ ...makeDialogue(['Hello', 'Bye']), page: 1 });

		expect(advance(last)).toBeNull();
	});
});

describe('talk ids', () => {
	const written = new Set(['magic', 'software']);

	it('gives each character their own lines for each id', () => {
		for (const id of talkIds()) {
			expect(talkDialogueFor(id, 'Uno', id)).not.toEqual(talkDialogueFor(id, 'Pikuniku', id));
		}
	});

	it('stands in for anything not written yet, naming what was bonked', () => {
		expect(talkDialogueFor('nothing-yet', 'Uno', 'far too many')).toEqual([
			{ speaker: 'Uno', text: 'Uno bonking far too many' }
		]);
	});

	it('finds nothing wrong when every id is written and marked outside links', () => {
		const marks = [
			{ id: 'magic', inLink: false },
			{ id: 'software', inLink: false }
		];

		expect(talkProblems(marks, written)).toEqual([]);
	});

	it('catches ids marked with nothing written, written with nothing marked, or in a link', () => {
		const marks = [
			{ id: 'magic', inLink: true },
			{ id: 'magik', inLink: false }
		];

		expect(talkProblems(marks, written)).toEqual([
			'data-talk="magic" is inside a link, so it can\'t be bonked.',
			'data-talk="magik" has no dialogue in dialogue.ts.',
			'"software" in dialogue.ts has no data-talk="software" on the page.'
		]);
	});

	it('opens a text box with no one to talk to', () => {
		expect(openTalkDialogue(1, 'Pikuniku', 'magic', 'Magic')).toMatchObject({
			starter: 1,
			listener: null,
			lines: [{ speaker: 'Pikuniku', text: 'Pikuniku bonking Magic' }]
		});
	});
});
