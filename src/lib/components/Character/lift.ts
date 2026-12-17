// Pikuniku giving Uno a lift: when Uno's been stuck down on the grass a while,
// Pikuniku comes over, picks him up, hops up a line or two of the text with
// him on its head, and sets him down there. Kept free of the DOM like the
// characters' other logic.

import type { CharacterState, HeldKeys, Ledge } from './character';

export type Lift = {
	/** Who's giving the lift, and who's getting it, by index */
	lifter: number;
	rider: number;
	/** Going over to them; hopping up with them on board; or done, to set them down */
	phase: 'fetch' | 'climb' | 'setDown';
	/** How many ledges up it's hopped, and how many it means to */
	hops: number;
	goal: number;
	/** How high the lifter was standing when it last landed, to count its hops */
	height: number;
	/** Seconds since it started, to give up on one that's taking too long */
	time: number;
};

/** How long someone has to be stuck on the grass before they're offered a lift, in seconds */
export const STUCK_TIME = 15;
/** How long a lift can take before it's given up on, in seconds */
export const LIFT_TIME = 25;
/** How close to the rider the lifter has to get to pick them up, in pixels */
export const PICK_UP_REACH = 6;
/** Close enough to where it's heading, in pixels */
const THERE = 3;
/** How far in from the ends of a ledge to jump up onto it, so it lands squarely */
const INSET = 6;
/** A ledge is only worth hopping up to if it's at least this much higher, in pixels */
const SHORTEST_HOP = 24;
/** And at most this much short of the jump's full height, to be sure of making it */
const SPARE = 8;

export function startLift(lifter: number, rider: number, random: () => number): Lift {
	return {
		lifter,
		rider,
		phase: 'fetch',
		hops: 0,
		goal: random() < 0.5 ? 1 : 2,
		height: 0,
		time: 0
	};
}

/**
 * The next ledge up to hop onto from `state` with a jump `jumpHeight` high,
 * and where to stand to jump onto it: the nearest one in reach
 */
export function nextLedgeUp(
	state: CharacterState,
	ledges: Ledge[],
	jumpHeight: number
): { ledge: Ledge; x: number } | null {
	let best: { ledge: Ledge; x: number; distance: number } | null = null;
	for (const ledge of ledges) {
		const rise = ledge.height - state.y;
		if (rise < SHORTEST_HOP || rise > jumpHeight - SPARE || ledge.right - ledge.left < INSET * 2) {
			continue;
		}
		const x = Math.min(Math.max(state.x, ledge.left + INSET), ledge.right - INSET);
		const distance = Math.abs(x - state.x);
		if (!best || distance < best.distance) {
			best = { ledge, x, distance };
		}
	}
	return best && { ledge: best.ledge, x: best.x };
}

/** The keys that walk someone at `state` toward `x`, jumping once they're there if `jump` */
export function keysToward(state: CharacterState, x: number, jump = false): HeldKeys {
	const off = x - state.x;
	const there = Math.abs(off) <= THERE;
	return {
		left: !there && off < 0,
		right: !there && off > 0,
		sleep: false,
		jump: jump && there && state.grounded
	};
}

/** Whether someone at `state` is close enough to `x` to stop */
export function isThere(state: CharacterState, x: number, reach = THERE) {
	return Math.abs(x - state.x) <= reach;
}
