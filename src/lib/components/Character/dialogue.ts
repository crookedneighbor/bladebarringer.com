// What the characters say to each other when the player talks to someone

export type Line = {
	/** Who says this line, by name: either of the two talking */
	speaker: string;
	text: string;
};

/**
 * The conversations, by who starts them (the character the player is
 * controlling) and then who they're talking to. Each line is one page of the
 * text box, shown in order, so they can go back and forth.
 */
const DIALOGUE: Record<string, Record<string, Line[]>> = {
	Uno: {
		Pikuniku: [
			{ speaker: 'Uno', text: 'Uno talking to Pikuniku' },
			{ speaker: 'Pikuniku', text: 'Pikuniku talking to Uno' }
		],
		Cloud: [
			{ speaker: 'Uno', text: 'Uno talking to Cloud' },
			{ speaker: 'Cloud', text: 'Cloud talking to Uno' }
		]
	},
	Pikuniku: {
		Uno: [
			{ speaker: 'Pikuniku', text: 'Pikuniku talking to Uno' },
			{ speaker: 'Uno', text: 'Uno talking to Pikuniku' }
		],
		Cloud: [
			{ speaker: 'Pikuniku', text: 'Pikuniku talking to Cloud' },
			{ speaker: 'Cloud', text: 'Cloud talking to Pikuniku' }
		]
	},
	Cloud: {
		Uno: [
			{ speaker: 'Cloud', text: 'Cloud talking to Uno' },
			{ speaker: 'Uno', text: 'Uno talking to Cloud' }
		],
		Pikuniku: [
			{ speaker: 'Cloud', text: 'Cloud talking to Pikuniku' },
			{ speaker: 'Pikuniku', text: 'Pikuniku talking to Cloud' }
		]
	}
};

/** What's said when `starter` talks to `listener`, with a stand-in for pairs not written yet */
export function dialogueFor(
	starter: string,
	listener: string,
	dialogue: Record<string, Record<string, Line[]>> = DIALOGUE
): Line[] {
	return (
		dialogue[starter]?.[listener] ?? [
			{ speaker: starter, text: `${starter} talking to ${listener}` }
		]
	);
}

/** Every pair written, for checking the lines */
export function allDialogue() {
	return Object.entries(DIALOGUE).flatMap(([starter, listeners]) =>
		Object.entries(listeners).map(([listener, lines]) => ({ starter, listener, lines }))
	);
}

/** How fast the text types out, in letters per second */
const TYPE_SPEED = 40;

export type Dialogue = {
	/** Indexes of who started talking (the player's character) and who they're talking to */
	starter: number;
	listener: number;
	lines: Line[];
	/** The line showing now */
	page: number;
	/** How many letters of the line have typed out so far; fractional between frames */
	typed: number;
};

export function openDialogue(
	starter: number,
	listener: number,
	starterName: string,
	listenerName: string
): Dialogue {
	return { starter, listener, lines: dialogueFor(starterName, listenerName), page: 0, typed: 0 };
}

export function currentLine(dialogue: Dialogue): Line {
	return dialogue.lines[dialogue.page];
}

/** The line's letters, counting emoji and accented letters as one each */
function letters(dialogue: Dialogue) {
	return [...currentLine(dialogue).text];
}

/** Whether the whole line has typed out */
export function isTyped(dialogue: Dialogue) {
	return dialogue.typed >= letters(dialogue).length;
}

/** Type out a little more of the line */
export function typeOut(dialogue: Dialogue, dt: number): Dialogue {
	if (isTyped(dialogue)) {
		return dialogue;
	}
	return {
		...dialogue,
		typed: Math.min(letters(dialogue).length, dialogue.typed + TYPE_SPEED * dt)
	};
}

/** Show the whole line at once */
export function finishTyping(dialogue: Dialogue): Dialogue {
	return { ...dialogue, typed: letters(dialogue).length };
}

/** The line split into what's typed out so far and what's still to come */
export function typedText(dialogue: Dialogue) {
	const all = letters(dialogue);
	const shown = Math.floor(dialogue.typed);
	return { shown: all.slice(0, shown).join(''), hidden: all.slice(shown).join('') };
}

/**
 * Pressing on: finish typing the line if it's still going, otherwise turn to
 * the next line, or close the text box after the last one
 */
export function advance(dialogue: Dialogue): Dialogue | null {
	if (!isTyped(dialogue)) {
		return finishTyping(dialogue);
	}
	const page = dialogue.page + 1;
	return page < dialogue.lines.length ? { ...dialogue, page, typed: 0 } : null;
}
