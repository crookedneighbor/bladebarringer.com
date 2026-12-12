import {
	advance,
	allDialogue,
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
