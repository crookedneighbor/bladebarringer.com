import type { CharacterSprite } from './character';

/**
 * Uno's sheet has a row each for idling and walking in each direction, then a
 * sleep row: four frames settling down, then two that loop like breathing.
 * The last row is him looking startled, for while he's being carried.
 */
export const uno: CharacterSprite = {
	name: 'Uno',
	src: '/uno.png',
	columns: 9,
	rows: 6,
	idle: {
		left: { row: 0, start: 0, count: 3, fps: 4, faces: 'left' },
		right: { row: 1, start: 0, count: 3, fps: 4, faces: 'right' }
	},
	walk: {
		left: { row: 2, start: 0, count: 9, fps: 7, faces: 'left' },
		right: { row: 3, start: 0, count: 9, fps: 7, faces: 'right' }
	},
	sleep: {
		fallAsleep: { row: 4, start: 0, count: 4, fps: 6, faces: 'left' },
		// Slow, like breathing
		asleep: { row: 4, start: 4, count: 2, fps: 1.25, faces: 'left' }
	},
	held: { row: 5, start: 0, count: 1, fps: 1, faces: 'front' },
	// His body's only 11 sprite pixels tall under his crown, so anyone riding sits down into it
	rideHeight: 20,
	// A small hop, now and then on his own when there's something within reach above him,
	// but he can pull himself up a little higher than that, and ooze up the side of a letter
	jump: { height: 32, time: 0.36, mantle: 12, wanderRate: 0.5 },
	climb: { speed: 36 }
};

/**
 * Pikuniku's sheet is one row: two idle frames facing the viewer, eight walking
 * right, then one for jumping and two for falling. He doesn't sleep, but he's
 * springy. Carried, he looks like he's mid-jump.
 */
export const pikuniku: CharacterSprite = {
	name: 'Pikuniku',
	src: '/pikuniku.png',
	columns: 18,
	rows: 1,
	idle: { row: 0, start: 0, count: 2, fps: 2.5, faces: 'front' },
	// Quicker steps to go with his quicker pace
	walk: { row: 0, start: 2, count: 8, fps: 13, faces: 'right' },
	air: {
		rising: { row: 0, start: 10, count: 1, fps: 1, faces: 'right' },
		falling: { row: 0, start: 11, count: 2, fps: 8, faces: 'right' }
	},
	// While someone's carrying him, he holds his jumping frame
	held: { row: 0, start: 10, count: 1, fps: 1, faces: 'right' },
	// Much higher than Uno. On his own, he hops up onto underlines he passes under.
	jump: { height: 90, time: 0.63, wanderRate: 0.2 },
	// Faster than Uno, wandering and when steered
	speed: { wander: 52, controlled: 88 },
	// And kind: Uno can't jump far, so Pikuniku comes and gives him a lift when he's stuck
	givesLifts: true
};
