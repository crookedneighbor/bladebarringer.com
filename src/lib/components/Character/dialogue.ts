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

/**
 * What each character says on bonking something from below, by its talk id.
 * Mark what can be bonked in the page with `data-talk="<id>"` on an element
 * around it, whether a letter, a word or a phrase:
 *
 *     <span data-talk="magic">Magic</span>
 *
 * Only letters inside a `data-talk` are solid; every other letter lets
 * characters jump straight through. In development, the page warns about ids
 * here with nothing marked on the page, marked ids with nothing here, and
 * any `data-talk` inside a link (links always let characters through, to land
 * on their underlines).
 */
const TALK_DIALOGUE: Record<string, Record<string, Line[]>> = {
	magic: {
		Uno: [{ speaker: 'Uno', text: 'Uno bonking Magic' }],
		Pikuniku: [{ speaker: 'Pikuniku', text: 'Pikuniku bonking Magic' }]
	},
	software: {
		Uno: [{ speaker: 'Uno', text: 'Uno bonking software' }],
		Pikuniku: [{ speaker: 'Pikuniku', text: 'Pikuniku bonking software' }]
	},
	friends: {
		Uno: [{ speaker: 'Uno', text: 'Uno bonking friends' }],
		Pikuniku: [{ speaker: 'Pikuniku', text: 'Pikuniku bonking friends' }]
	}
};

/** Every talk id with something written for it */
export function talkIds(dialogue: Record<string, unknown> = TALK_DIALOGUE): Set<string> {
	return new Set(Object.keys(dialogue));
}

/**
 * What `character` says on bonking the thing marked `id`, with a stand-in
 * naming what they bonked (`label`) for anything not written yet
 */
export function talkDialogueFor(
	id: string,
	character: string,
	label: string,
	dialogue: Record<string, Record<string, Line[]>> = TALK_DIALOGUE
): Line[] {
	return (
		dialogue[id]?.[character] ?? [{ speaker: character, text: `${character} bonking ${label}` }]
	);
}

/** What a talk id on the page is: where it's marked, and whether that's inside a link */
export type TalkMark = { id: string; inLink: boolean };

/**
 * Problems with the talk ids: marked on the page with nothing written, written
 * with nothing marked, or marked inside a link, where it can never be bonked
 */
export function talkProblems(marks: TalkMark[], written: Set<string> = talkIds()): string[] {
	const marked = new Set(marks.map((mark) => mark.id));
	return [
		...marks
			.filter((mark) => mark.inLink)
			.map((mark) => `data-talk="${mark.id}" is inside a link, so it can't be bonked.`),
		...[...marked]
			.filter((id) => !written.has(id))
			.map((id) => `data-talk="${id}" has no dialogue in dialogue.ts.`),
		...[...written]
			.filter((id) => !marked.has(id))
			.map((id) => `"${id}" in dialogue.ts has no data-talk="${id}" on the page.`)
	];
}

/** How fast the text types out, in letters per second */
const TYPE_SPEED = 40;

export type Dialogue = {
	/** Indexes of who started talking (the player's character) and who they're talking
	 * to, if anyone: bonking a word has no one to talk to */
	starter: number;
	listener: number | null;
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

/** What the player's character says after bonking something marked `id` (`label` is its text) */
export function openTalkDialogue(
	starter: number,
	starterName: string,
	id: string,
	label: string
): Dialogue {
	return {
		starter,
		listener: null,
		lines: talkDialogueFor(id, starterName, label),
		page: 0,
		typed: 0
	};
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
