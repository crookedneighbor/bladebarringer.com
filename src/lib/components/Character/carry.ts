// Characters can ride on each other's heads and on the cloud: anything that
// can carry someone is a moving platform. Kept free of the DOM, like the other
// characters' logic.

import { isAirborne, type CharacterState, type Ledge } from './character';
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
 * Move riders with whatever carries them. `before` and `after` are each
 * platform before and after everyone moved this frame, in the same order.
 * Anyone standing on a platform moves as it did. `maxX` keeps them on the strip.
 */
export function carry(
	states: CharacterState[],
	before: Platform[],
	after: Platform[],
	maxX: number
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
		}
		return state;
	});
}

/** Whether anyone is riding a platform */
export function hasRider(states: CharacterState[], platform: Platform) {
	return states.some((state, index) => isStandingOn(state, index, platform));
}

/**
 * Pick up whoever `picker` is standing on: the picker takes their place, and
 * they go up on the picker's head, to be carried from there
 */
export function pickUpFrom(
	states: CharacterState[],
	picker: number,
	picked: number
): CharacterState[] {
	const below = states[picked];
	if (!below || !states[picker]) {
		return states;
	}
	const spot = { x: below.x, targetX: below.x, vy: 0 };
	return states.map((state, index) => {
		if (index === picker) {
			return { ...state, ...spot, y: below.y, grounded: below.grounded };
		}
		if (index === picked) {
			return { ...state, ...spot, y: below.y + HEAD_HEIGHT, grounded: true };
		}
		return state;
	});
}

/**
 * How far above the top of someone's head the cloud's underside can be and
 * still pick them up: enough to reach down to someone on the grass, since
 * the cloud can't sink lower than about 42 pixels above their head
 */
export const CLOUD_PICK_REACH = 48;

/**
 * Whether a platform (the cloud) is right on top of someone, close enough to
 * pick them up: just above their head, or down over them, not below their feet
 */
export function isRightAbove(state: CharacterState, platform: Platform) {
	const gap = platform.bottom - (state.y + HEAD_HEIGHT);
	return (
		state.grounded &&
		gap <= CLOUD_PICK_REACH &&
		platform.bottom >= state.y &&
		state.x >= platform.left &&
		state.x <= platform.right
	);
}

/** How close someone has to be to grab, side to side, in pixels */
export const GRAB_REACH = 40;
/** Once in reach, how far they can get before they're out of it, so it doesn't flicker at the edge */
const GRAB_LEAVE = GRAB_REACH + 8;

/**
 * Who `picker` could grab: the nearest other character standing on the same
 * ground close by. Whoever's already in reach (`reaching`) stays in reach
 * until a little further off. `free` says who can be grabbed at all.
 */
export function findGrabbable(
	states: CharacterState[],
	picker: number,
	reaching: number | null,
	free: (index: number) => boolean = () => true
): number | null {
	const self = states[picker];
	if (!self || isAirborne(self)) {
		return null;
	}
	let nearest: number | null = null;
	let nearestDistance = Infinity;
	states.forEach((state, index) => {
		const distance = Math.abs(state.x - self.x);
		const reach = index === reaching ? GRAB_LEAVE : GRAB_REACH;
		if (
			index !== picker &&
			free(index) &&
			!isAirborne(state) &&
			Math.abs(state.y - self.y) < 1 &&
			distance <= reach &&
			distance < nearestDistance
		) {
			nearest = index;
			nearestDistance = distance;
		}
	});
	return nearest;
}

/** Grab someone close by: up onto the picker's head, to be carried from there */
export function grab(states: CharacterState[], picker: number, picked: number): CharacterState[] {
	const self = states[picker];
	if (!self || !states[picked]) {
		return states;
	}
	return states.map((state, index) =>
		index === picked
			? {
					...state,
					x: self.x,
					targetX: self.x,
					y: self.y + HEAD_HEIGHT,
					vy: 0,
					grounded: true
				}
			: state
	);
}

/** Put someone on top of a platform, to ride it */
export function placeOn(state: CharacterState, platform: Platform): CharacterState {
	const x = Math.min(Math.max(state.x, platform.left), platform.right);
	return { ...state, x, targetX: x, y: platform.height, vy: 0, grounded: true };
}
