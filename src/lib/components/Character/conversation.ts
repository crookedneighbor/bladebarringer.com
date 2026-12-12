// Characters who meet while wandering sometimes stop for a little chat in
// speech bubbles. Kept free of the DOM, like the movement logic.

import { isAirborne, releaseControl, type CharacterState } from './character';

export type Bubble = 'exclaim' | 'question' | 'ellipsis';

/** Which frame of the speech bubble sheet shows each bubble */
export const BUBBLE_COLUMNS: Record<Bubble, number> = { exclaim: 0, question: 1, ellipsis: 2 };

const BUBBLES: Bubble[] = ['exclaim', 'question', 'ellipsis'];

export type Line = {
	/** Index of the character speaking */
	speaker: number;
	bubble: Bubble;
};

export type Conversation = {
	/** Indexes of the two characters chatting */
	between: [number, number];
	lines: Line[];
	/** Seconds since the chat started */
	elapsed: number;
};

/** How close characters need to be to chat: their left edges, in displayed pixels */
export const CHAT_DISTANCE = 40;
/** While close enough, how likely they are to start chatting, per second */
const CHAT_RATE = 0.6;
/** How long each line of the chat lasts, in seconds */
export const LINE_TIME = 1.2;
/** The bubble shows for most of its line, with a short pause before the next */
const BUBBLE_SHARE = 0.8;
/** How long before anyone chats again, in seconds */
export const CHAT_COOLDOWN = 15;

type Random = () => number;

/** Up and about on their own: not jumping, falling or asleep */
function canChat(state: CharacterState) {
	return !isAirborne(state) && (state.mode === 'idle' || state.mode === 'walk');
}

/**
 * Two characters who are close enough to chat and happen to start, if any.
 * `free` says which characters are wandering on their own (not being steered).
 */
export function findChatPartners(
	states: CharacterState[],
	free: boolean[],
	dt: number,
	random: Random = Math.random
): [number, number] | null {
	for (let i = 0; i < states.length; i++) {
		for (let j = i + 1; j < states.length; j++) {
			const [a, b] = [states[i], states[j]];
			const close = Math.abs(a.x - b.x) <= CHAT_DISTANCE;
			// Standing on the same thing, not one on the grass and one on an underline
			const level = Math.abs(a.y - b.y) < 1;
			if (
				free[i] &&
				free[j] &&
				canChat(a) &&
				canChat(b) &&
				close &&
				level &&
				random() < CHAT_RATE * dt
			) {
				return [i, j];
			}
		}
	}
	return null;
}

/** Three to five lines, taking turns, opening with "!" */
export function startConversation(between: [number, number], random: Random = Math.random) {
	const count = 3 + Math.floor(random() * 3);
	let speaker = random() < 0.5 ? between[0] : between[1];
	const lines: Line[] = [];
	for (let i = 0; i < count; i++) {
		const bubble = i === 0 ? 'exclaim' : BUBBLES[Math.floor(random() * BUBBLES.length)];
		lines.push({ speaker, bubble });
		speaker = speaker === between[0] ? between[1] : between[0];
	}
	return { between, lines, elapsed: 0 } satisfies Conversation;
}

/** The bubble showing right now, if any (there's a short pause between lines) */
export function currentLine(conversation: Conversation): Line | undefined {
	const index = Math.floor(conversation.elapsed / LINE_TIME);
	const intoLine = conversation.elapsed - index * LINE_TIME;
	return intoLine < LINE_TIME * BUBBLE_SHARE ? conversation.lines[index] : undefined;
}

export function isFinished(conversation: Conversation) {
	return conversation.elapsed >= conversation.lines.length * LINE_TIME;
}

/** Stop and turn toward each other for as long as the chat lasts */
export function faceEachOther(
	a: CharacterState,
	b: CharacterState
): [CharacterState, CharacterState] {
	const stop = (state: CharacterState, other: CharacterState): CharacterState => ({
		...state,
		mode: 'idle',
		facing: other.x < state.x ? 'left' : 'right',
		targetX: state.x,
		elapsed: 0,
		duration: Infinity
	});
	return [stop(a, b), stop(b, a)];
}

/** Go back to wandering after a chat */
export function endChat(state: CharacterState, random: Random = Math.random) {
	return releaseControl(state, random);
}
