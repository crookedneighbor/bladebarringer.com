// Characters can ride on each other's heads and on the cloud: anything that
// can carry someone is a moving platform. Kept free of the DOM, like the other
// characters' logic.

import type { CharacterState, Ledge } from './character';
import {
	CLOUD_BOTTOMS,
	CLOUD_SIDES,
	CLOUD_TOPS,
	bobOffset,
	cloudFrame,
	type CloudState
} from './cloud';

/**
 * Something that can carry characters: a one-way platform like an underline,
 * but one that moves. `left` and `right` are where a rider's left edge can be
 * while standing on it, `height` is its top and `bottom` its underside, in
 * pixels above the grass like a character's `y`.
 */
export type Platform = Ledge & {
	/** Who it is: a character's index, or the cloud's */
	carrier: number;
	bottom: number;
};

/** How far the top of a character's head is above their feet: their sprite is 30 of its 32 pixels tall */
export const HEAD_HEIGHT = 30;

/** A character's head, as a platform for someone `size` wide to stand on */
export function headPlatform(state: CharacterState, carrier: number, size: number): Platform {
	return {
		carrier,
		left: state.x - size / 2,
		right: state.x + size / 2,
		height: state.y + HEAD_HEIGHT,
		bottom: state.y
	};
}

/**
 * The top of the cloud, as a platform. `ground` is how far down the sky the
 * characters' feet are when they're on the grass.
 */
export function cloudPlatform(
	state: CloudState,
	carrier: number,
	ground: number,
	size: number
): Platform {
	const frame = cloudFrame(state);
	const top = state.y + bobOffset(state);
	return {
		carrier,
		left: state.x + CLOUD_SIDES.left - size / 2,
		right: state.x + CLOUD_SIDES.right - size / 2,
		height: ground - (top + CLOUD_TOPS[frame]),
		bottom: ground - (top + CLOUD_BOTTOMS[frame])
	};
}

/** How far above someone's feet a rising platform's underside can be and still scoop them up */
const SCOOP_REACH = 12;

/** Whether someone is standing on a platform (not their own head) */
export function isStandingOn(state: CharacterState, index: number, platform: Platform) {
	return (
		platform.carrier !== index &&
		state.grounded &&
		Math.abs(state.y - platform.height) < 1 &&
		state.x >= platform.left &&
		state.x <= platform.right
	);
}

/**
 * Whether a platform rising through someone standing scoops them up: they
 * overlap and it's coming up from below their feet, so they end up on top.
 * A grabbing carrier picks up anyone it rises into, wherever it meets them.
 */
function isScooped(
	state: CharacterState,
	index: number,
	before: Platform,
	after: Platform,
	grabbing: boolean
): boolean {
	const rising = after.height > before.height;
	const overlapping = state.y < before.height && state.y + HEAD_HEIGHT > before.bottom;
	const over = state.x >= after.left && state.x <= after.right;
	return (
		before.carrier !== index &&
		rising &&
		state.grounded &&
		overlapping &&
		over &&
		(grabbing || state.y >= before.bottom - SCOOP_REACH)
	);
}

/**
 * Move riders with whatever carries them. `before` and `after` are each
 * platform before and after everyone moved this frame, in the same order.
 * Anyone standing on a platform moves as it did; anyone it rose up through
 * from below ends up on top. `maxX` keeps them on the strip. `grabber`, if
 * given, is a carrier that picks up anyone it rises into.
 */
export function carry(
	states: CharacterState[],
	before: Platform[],
	after: Platform[],
	maxX: number,
	grabber: number | null = null
): CharacterState[] {
	return states.map((state, index) => {
		for (let i = 0; i < before.length; i++) {
			const [was, now] = [before[i], after[i]];
			if (!now || now.carrier !== was.carrier) {
				continue;
			}
			if (isStandingOn(state, index, was)) {
				const dx = now.left - was.left;
				const x = Math.min(Math.max(state.x + dx, 0), maxX);
				const targetX = Math.min(Math.max(state.targetX + dx, 0), maxX);
				return { ...state, x, targetX, y: now.height };
			}
			if (isScooped(state, index, was, now, was.carrier === grabber)) {
				return { ...state, y: now.height, vy: 0, grounded: true };
			}
		}
		return state;
	});
}

/** Whether anyone is riding a platform */
export function hasRider(states: CharacterState[], platform: Platform) {
	return states.some((state, index) => isStandingOn(state, index, platform));
}
