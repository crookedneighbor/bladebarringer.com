// Little ways the characters let on that they can be played with: they look
// at the pointer when it comes near, and now and then one stops and looks up
// with a question or an exclamation over their head. Kept free of the DOM,
// like their other logic.

import { isAirborne, type CharacterState } from './character';
import type { Bubble } from './conversation';

/** How near the pointer has to come for them to notice it, in pixels */
export const NOTICE_DISTANCE = 150;
/** Right above or below them, they don't keep turning back and forth */
const DEAD_ZONE = 6;

/** How long between glances while nobody's being played, in seconds */
export const GLANCE_WAIT = { min: 30, max: 60 };
/** And once the player's found out they can play, now and then, for company */
export const KNOWN_GLANCE_WAIT = { min: 120, max: 240 };
/** How long a glance lasts, with its bubble showing, in seconds */
export const GLANCE_TIME = 2;
/** What they might have over their head when they glance up */
export const GLANCE_BUBBLES: Bubble[] = ['question', 'exclaim'];

/** Standing about on their own, free to turn or stop: not walking, asleep, or in the air */
function standing(state: CharacterState) {
	return state.mode === 'idle' && !isAirborne(state);
}

/**
 * Standing about with the pointer near, they turn to face it. `dx` and `dy`
 * are how far the pointer is from the middle of them, across and down.
 * Walking, they keep looking where they're going.
 */
export function facePointer(state: CharacterState, dx: number, dy: number): CharacterState {
	if (!standing(state) || Math.hypot(dx, dy) > NOTICE_DISTANCE || Math.abs(dx) < DEAD_ZONE) {
		return state;
	}
	const facing = dx < 0 ? 'left' : 'right';
	return facing === state.facing ? state : { ...state, facing };
}

/** How long till the next glance, given a random number from 0 to 1 */
export function glanceWait(random: number, known: boolean) {
	const { min, max } = known ? KNOWN_GLANCE_WAIT : GLANCE_WAIT;
	return min + random * (max - min);
}

/** Who glances up, of those `free` to: anyone up and about on their feet, if anyone */
export function pickGlancer(
	actors: CharacterState[],
	free: boolean[],
	random: () => number = Math.random
): number | null {
	const able = actors.flatMap((state, index) =>
		free[index] && !isAirborne(state) && (state.mode === 'idle' || state.mode === 'walk')
			? [index]
			: []
	);
	return able.length === 0 ? null : able[Math.floor(random() * able.length)];
}

/** Glancing up, they stop where they are for a moment, and a little longer after */
export function startGlance(state: CharacterState): CharacterState {
	return { ...state, mode: 'idle', elapsed: 0, duration: GLANCE_TIME + 0.6 };
}
