import { describe, expect, it } from 'vitest';
import type { CharacterState, Ledge } from './character';
import { keysToward, nextLedgeUp, startLift } from './lift';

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

describe('a lift', () => {
	it('starts by going to fetch them, meaning to hop up one or two ledges', () => {
		expect(startLift(1, 0, () => 0.2)).toMatchObject({
			lifter: 1,
			rider: 0,
			phase: 'fetch',
			goal: 1
		});
		expect(startLift(1, 0, () => 0.8).goal).toBe(2);
	});
});

describe('nextLedgeUp', () => {
	const jump = 90;

	it('picks the nearest ledge in reach, and where under it to jump from', () => {
		const near: Ledge = { left: 150, right: 300, height: 72 };
		const far: Ledge = { left: 500, right: 600, height: 72 };
		expect(nextLedgeUp(makeState(), [far, near], jump)).toEqual({ ledge: near, x: 156 });
	});

	it('leaves out ledges too high, too low, or too short to land on', () => {
		const ledges: Ledge[] = [
			{ left: 0, right: 300, height: 88 },
			{ left: 0, right: 300, height: 10 },
			{ left: 90, right: 95, height: 50 }
		];
		expect(nextLedgeUp(makeState(), ledges, jump)).toBeNull();
	});

	it('jumps from right where it is when it is already under one', () => {
		const ledge: Ledge = { left: 0, right: 300, height: 72 };
		expect(nextLedgeUp(makeState({ x: 120 }), [ledge], jump)?.x).toBe(120);
	});
});

describe('keysToward', () => {
	it('walks toward where it is heading, then jumps once there', () => {
		expect(keysToward(makeState(), 200, true)).toMatchObject({ right: true, jump: false });
		expect(keysToward(makeState(), 20, true)).toMatchObject({ left: true, jump: false });
		expect(keysToward(makeState(), 101, true)).toMatchObject({
			left: false,
			right: false,
			jump: true
		});
		expect(keysToward(makeState(), 101)).toMatchObject({ jump: false });
	});
});
