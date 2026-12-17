import { describe, expect, it } from 'vitest';
import { LANDING_SQUASH_TIME, type CharacterState } from './character';
import { climbUp, joinWalls, wallAhead, type Wall } from './climb';

function makeState(overrides: Partial<CharacterState> = {}): CharacterState {
	return {
		mode: 'idle',
		facing: 'right',
		x: 100,
		targetX: 100,
		elapsed: 0,
		duration: 1,
		y: 0,
		vy: 0,
		squash: 0,
		stretch: 0,
		grounded: true,
		...overrides
	};
}

/** A letter on a line whose foot is `bottom` above the grass, `height` tall */
function letter(left: number, right: number, bottom: number, height: number): Wall {
	return { left, right, bottom, height: bottom + height };
}

describe('joining letters into walls', () => {
	it('joins letters side by side on a line, across the gap between words', () => {
		const walls = joinWalls([
			letter(0, 20, 78, 28),
			letter(20, 40, 78, 28),
			letter(52, 70, 78, 28)
		]);
		expect(walls).toEqual([letter(0, 70, 78, 28)]);
	});

	it('keeps letters on other lines, or far apart, separate', () => {
		const walls = joinWalls([
			letter(0, 20, 78, 28),
			letter(200, 220, 78, 28),
			letter(0, 20, 137, 28)
		]);
		expect(walls).toHaveLength(3);
	});
});

describe('wallAhead', () => {
	const word = letter(80, 140, 78, 28);

	it('finds the letter in front of his feet, standing on its underline', () => {
		expect(wallAhead(makeState({ y: 72 }), [word])).toBe(word);
	});

	it("doesn't find letters too far above his feet, or ones he's not in front of", () => {
		expect(wallAhead(makeState({ y: 0 }), [word])).toBeNull();
		expect(wallAhead(makeState({ x: 300, y: 72 }), [word])).toBeNull();
	});

	it("doesn't climb what he's already on top of, or while in the air", () => {
		expect(wallAhead(makeState({ y: 106 }), [word])).toBeNull();
		expect(wallAhead(makeState({ y: 72, grounded: false }), [word])).toBeNull();
	});

	it('finds a letter lying on the grass', () => {
		const fallen = letter(90, 110, 0, 37);
		expect(wallAhead(makeState(), [fallen])).toBe(fallen);
	});
});

describe('climbUp', () => {
	const word = letter(80, 140, 78, 28);

	it('oozes up, stretched, then stands on top squashed', () => {
		let state = makeState({ y: 72 });
		state = climbUp(state, word, 36, 0.5);
		expect(state).toMatchObject({ y: 90, grounded: false, mode: 'walk' });
		expect(state.stretch).toBeGreaterThan(0);
		state = climbUp(state, word, 36, 1);
		expect(state).toMatchObject({ y: 106, grounded: true, squash: LANDING_SQUASH_TIME });
	});
});
