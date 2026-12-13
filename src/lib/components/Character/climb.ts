// Uno can ooze up the side of a letter, from whatever he's standing on to the
// top of it, and perch up there. Kept free of the DOM like the characters'
// other logic.

import { LANDING_SQUASH_TIME, isOver, type CharacterState, type Ledge } from './character';

/**
 * A letter to climb, or a run of letters side by side: a ledge across its
 * top (`height`), with its foot `bottom` high, in pixels above the grass
 */
export type Wall = Ledge & { bottom: number };

/** How far a letter's foot can be from his feet for him to start up it, in pixels */
const FOOT_REACH = 10;
/** Nothing shorter than this above his feet is worth climbing, in pixels */
const SHORTEST_CLIMB = 10;
/** Letters this close together, side by side on one line, are one run to climb and walk along */
const RUN_GAP = 16;

/**
 * Join letters side by side on the same line, with little room between them
 * (the gap between words, say), into one wall: one long perch to walk along
 */
export function joinWalls(walls: Wall[], gap = RUN_GAP): Wall[] {
	const sorted = [...walls].sort((a, b) => a.bottom - b.bottom || a.left - b.left);
	const joined: Wall[] = [];
	for (const wall of sorted) {
		const last = joined.at(-1);
		if (last && Math.abs(last.bottom - wall.bottom) < 1 && wall.left - last.right <= gap) {
			joined[joined.length - 1] = {
				...last,
				right: Math.max(last.right, wall.right),
				height: Math.max(last.height, wall.height)
			};
		} else {
			joined.push(wall);
		}
	}
	return joined;
}

/**
 * The letter right in front of someone standing at `state`, starting at their
 * feet and reaching up above them, to climb; or null if there's none
 */
export function wallAhead(state: CharacterState, walls: Wall[]): Wall | null {
	if (!state.grounded) {
		return null;
	}
	const ahead = walls.filter(
		(wall) =>
			isOver(wall, state.x) &&
			Math.abs(wall.bottom - state.y) <= FOOT_REACH &&
			wall.height - state.y >= SHORTEST_CLIMB
	);
	// The lowest, so he goes up one step at a time
	return ahead.reduce<Wall | null>(
		(lowest, wall) => (!lowest || wall.height < lowest.height ? wall : lowest),
		null
	);
}

/**
 * Ooze `dt` seconds further up `wall` at `speed` pixels per second, stretched
 * up as he goes. At the top he's standing on it, squashed a little.
 */
export function climbUp(
	state: CharacterState,
	wall: Wall,
	speed: number,
	dt: number
): CharacterState {
	const y = Math.min(state.y + speed * dt, wall.height);
	if (y >= wall.height) {
		return {
			...state,
			y: wall.height,
			vy: 0,
			grounded: true,
			squash: LANDING_SQUASH_TIME,
			stretch: 0
		};
	}
	// Stepping his walk frames over as he goes
	const elapsed = state.mode === 'walk' ? state.elapsed + dt : 0;
	return { ...state, y, vy: 0, grounded: false, squash: 0, stretch: 0.05, mode: 'walk', elapsed };
}
