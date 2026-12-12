// Characters who meet while wandering sometimes stop for a little chat in
// speech bubbles. Kept free of the DOM, like the movement logic.

import { isAirborne, isOver, releaseControl, type CharacterState, type Ledge } from './character';

export type Bubble = 'exclaim' | 'question' | 'ellipsis' | 'talk';

/** Which frame of the speech bubble sheet shows each bubble */
export const BUBBLE_COLUMNS: Record<Bubble, number> = {
	exclaim: 0,
	question: 1,
	ellipsis: 2,
	/** Not said in a chat: shown by someone the player could start a chat with */
	talk: 3
};

/** Mostly thoughtful "…", with the odd "!" or "?" */
const BUBBLE_WEIGHTS: [Bubble, number][] = [
	['ellipsis', 0.7],
	['exclaim', 0.15],
	['question', 0.15]
];

/** A bubble picked by weight, from a random number in [0, 1) */
export function pickBubble(roll: number): Bubble {
	let total = 0;
	for (const [bubble, weight] of BUBBLE_WEIGHTS) {
		total += weight;
		if (roll < total) {
			return bubble;
		}
	}
	return 'ellipsis';
}

export type Line = {
	/** Index of the character speaking */
	speaker: number;
	bubble: Bubble;
};

export type Conversation = {
	/** Indexes of the two characters chatting */
	between: [number, number];
	/** Where each of them stands to chat, side by side without overlapping */
	spots: [number, number];
	/** Whether they've both reached their spots, so the talking has begun */
	gathered: boolean;
	lines: Line[];
	/** Seconds since the talking started */
	elapsed: number;
};

/** How close characters need to be to chat: their left edges, in displayed pixels */
export const CHAT_DISTANCE = 40;
/** While close enough, how likely they are to start chatting, per second */
const CHAT_RATE = 0.6;
/** How long each line of the chat lasts, in seconds */
export const LINE_TIME = 2.2;
/** The bubble shows for most of its line, with a short pause before the next */
const BUBBLE_SHARE = 0.8;
/** How far apart they stand to chat (left edge to left edge): a sprite's width plus a gap */
export const CHAT_SPACING = 40;
/** Once someone's offered to chat, how far away the player can go before they give up */
const PROMPT_LEAVE_DISTANCE = CHAT_DISTANCE + 8;
/** How long before anyone chats again, in seconds */
export const CHAT_COOLDOWN = 15;

type Random = () => number;

/** Up and about on their own: not jumping, falling or asleep */
export function canChat(state: CharacterState) {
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

/**
 * Where a character can stand while chatting: anywhere on the grass, or along
 * the underline they're on, so nobody walks off the edge mid-conversation
 */
export function chatBounds(state: CharacterState, ledges: Ledge[], maxX: number): [number, number] {
	if (state.y > 0) {
		const ledge = ledges.find((l) => isOver(l, state.x) && Math.abs(l.height - state.y) < 1);
		if (ledge) {
			return [Math.max(0, ledge.left), Math.min(maxX, ledge.right)];
		}
	}
	return [0, maxX];
}

/**
 * Spots for two characters to chat from: CHAT_SPACING apart around where they
 * met, keeping whoever was on the left on the left, and within bounds.
 */
export function chatSpots(
	a: CharacterState,
	b: CharacterState,
	[min, max]: [number, number]
): [number, number] {
	// If there isn't room to stand apart, get as close to it as there is
	const spacing = Math.min(CHAT_SPACING, Math.max(0, max - min));
	const middle = (a.x + b.x) / 2;
	const left = Math.min(Math.max(middle - spacing / 2, min), max - spacing);
	const right = left + spacing;
	return a.x <= b.x ? [left, right] : [right, left];
}

/**
 * Who the player's character could start a chat with: the nearest other
 * character close by on the same ground, who's up and about. Whoever's
 * already offering stays offering until the player moves a little further
 * away, so it doesn't flicker on and off at the edge.
 */
export function findPromptPartner(
	states: CharacterState[],
	controlled: number,
	offering: number | null
): number | null {
	const player = states[controlled];
	if (!player || !canChat(player)) {
		return null;
	}
	let nearest: number | null = null;
	let nearestDistance = Infinity;
	states.forEach((state, index) => {
		const distance = Math.abs(state.x - player.x);
		const reach = index === offering ? PROMPT_LEAVE_DISTANCE : CHAT_DISTANCE;
		const level = Math.abs(state.y - player.y) < 1;
		if (
			index !== controlled &&
			canChat(state) &&
			level &&
			distance <= reach &&
			distance < nearestDistance
		) {
			nearest = index;
			nearestDistance = distance;
		}
	});
	return nearest;
}

/** A rectangle in pixels, for working out who's near whom */
export type Box = { left: number; top: number; right: number; bottom: number };

/** How close (edge to edge) the cloud and a character need to be to talk */
const NEARBY_REACH = 24;
/** Once someone's offering, how far apart they can drift before they give up */
const NEARBY_LEAVE = NEARBY_REACH + 8;

/** The gap between two boxes, edge to edge; 0 if they touch or overlap */
export function boxGap(a: Box, b: Box) {
	const dx = Math.max(0, a.left - b.right, b.left - a.right);
	const dy = Math.max(0, a.top - b.bottom, b.top - a.bottom);
	return Math.hypot(dx, dy);
}

/** Whether two boxes are close enough to talk; a little further if already offering */
export function isNearby(a: Box, b: Box, offering: boolean) {
	return boxGap(a, b) <= (offering ? NEARBY_LEAVE : NEARBY_REACH);
}

/**
 * The nearest of `others` close enough to talk to `box`, by index. Entries
 * that are null (busy, asleep, the player themself) are skipped.
 */
export function nearestBox(box: Box, others: (Box | null)[], offering: number | null) {
	let nearest: number | null = null;
	let nearestGap = Infinity;
	others.forEach((other, index) => {
		if (!other || !isNearby(box, other, index === offering)) {
			return;
		}
		const gap = boxGap(box, other);
		if (gap < nearestGap) {
			nearest = index;
			nearestGap = gap;
		}
	});
	return nearest as number | null;
}

/** Three to five lines, taking turns */
export function startConversation(
	between: [number, number],
	spots: [number, number],
	random: Random = Math.random
) {
	const count = 3 + Math.floor(random() * 3);
	let speaker = random() < 0.5 ? between[0] : between[1];
	const lines: Line[] = [];
	for (let i = 0; i < count; i++) {
		lines.push({ speaker, bubble: pickBubble(random()) });
		speaker = speaker === between[0] ? between[1] : between[0];
	}
	return { between, spots, gathered: false, lines, elapsed: 0 } satisfies Conversation;
}

/** The bubble showing right now, if any (there's a short pause between lines) */
export function currentLine(conversation: Conversation): Line | undefined {
	if (!conversation.gathered) {
		return undefined;
	}
	const index = Math.floor(conversation.elapsed / LINE_TIME);
	const intoLine = conversation.elapsed - index * LINE_TIME;
	return intoLine < LINE_TIME * BUBBLE_SHARE ? conversation.lines[index] : undefined;
}

export function isFinished(conversation: Conversation) {
	return conversation.gathered && conversation.elapsed >= conversation.lines.length * LINE_TIME;
}

/**
 * Walk over to a chat spot at the given speed, then stand there facing the
 * other character for as long as the chat lasts
 */
export function gather(
	state: CharacterState,
	spot: number,
	partnerSpot: number,
	speed: number,
	dt: number
): CharacterState {
	const distance = spot - state.x;
	const travel = speed * dt;
	if (Math.abs(distance) > travel) {
		return {
			...state,
			mode: 'walk',
			facing: distance < 0 ? 'left' : 'right',
			x: state.x + Math.sign(distance) * travel,
			targetX: spot,
			elapsed: state.mode === 'walk' ? state.elapsed + dt : 0
		};
	}
	return {
		...state,
		mode: 'idle',
		facing: partnerSpot < spot ? 'left' : 'right',
		x: spot,
		targetX: spot,
		elapsed: state.mode === 'idle' ? state.elapsed + dt : 0,
		duration: Infinity
	};
}

/** Once both have reached their spots, the talking starts and the clock runs */
export function advanceConversation(
	conversation: Conversation,
	arrived: boolean,
	dt: number
): Conversation {
	if (conversation.gathered) {
		return { ...conversation, elapsed: conversation.elapsed + dt };
	}
	return { ...conversation, gathered: arrived };
}

/** How far the cloud will float over to chat with someone, in pixels */
export const CLOUD_CHAT_REACH = 240;
/** How likely the cloud is to drop by for a chat, per second */
const CLOUD_CHAT_RATE = 0.06;

/**
 * How many showers the cloud has before it next drops by for a chat: three to
 * five, so it rains about four times as often as it chats
 */
export function showersBeforeChat(random: Random = Math.random) {
	return 3 + Math.floor(random() * 3);
}

/**
 * The character the cloud drops by to chat with, if it feels like it now:
 * the nearest one within reach who's free to chat. `cloudCenter` and the
 * characters' `x` share the same left edge; `size` is a character's width.
 */
export function findCloudPartner(
	cloudCenter: number,
	states: CharacterState[],
	free: boolean[],
	size: number,
	dt: number,
	random: Random = Math.random
): number | null {
	if (random() >= CLOUD_CHAT_RATE * dt) {
		return null;
	}
	let nearest: number | null = null;
	let nearestDistance = Infinity;
	states.forEach((state, index) => {
		const distance = Math.abs(state.x + size / 2 - cloudCenter);
		if (
			free[index] &&
			canChat(state) &&
			distance <= CLOUD_CHAT_REACH &&
			distance < nearestDistance
		) {
			nearest = index;
			nearestDistance = distance;
		}
	});
	return nearest;
}

/** Go back to wandering after a chat */
export function endChat(state: CharacterState, random: Random = Math.random) {
	return releaseControl(state, random);
}
