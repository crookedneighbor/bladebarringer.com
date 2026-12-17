import { describe, expect, it } from 'vitest';
import {
	DRIFT_SPEED,
	HITBOX,
	MAX_SPEED,
	PUSH,
	STILL_AFTER,
	TUMBLE_SPEED,
	drift,
	hitboxOf,
	keepSamples,
	launchDrift,
	pointerVelocity,
	settled,
	type Box,
	type Drifter,
	type Pointer,
	type PointerSample
} from './drift';

const sky = { width: 1000, height: 600 };

/** Drifting upright, not spinning */
const upright = { angle: 0, spin: 0 };

/** Drift for `seconds`, in small steps, gathering up every hit */
function run(drifter: Drifter, seconds: number, solids: Box[] = []) {
	let next = drifter;
	const hits = [];
	for (let time = 0; time < seconds; time += 1 / 60) {
		const step = drift(next, 1 / 60, sky, solids);
		next = step.drifter;
		hits.push(...step.hits);
	}
	return { drifter: next, hits };
}

const speedOf = (drifter: Drifter) => Math.hypot(drifter.vx, drifter.vy);

/** A pointer just past her right side, half way down, going this fast */
function rightOf(drifter: Drifter, vx = 0, vy = 0): Pointer {
	const hitbox = hitboxOf(drifter);
	return { x: hitbox.x + HITBOX.width + 5, y: hitbox.y + HITBOX.height / 2, vx, vy };
}

describe('an astronaut drifting', () => {
	it('sets off near the top right, upright, at her usual speed', () => {
		for (const roll of [0, 0.4, 0.99]) {
			const drifter = launchDrift(sky, () => roll);
			expect(drifter.x).toBeGreaterThan(sky.width / 2);
			expect(drifter.y).toBeLessThan(sky.height / 2);
			expect(speedOf(drifter)).toBeCloseTo(DRIFT_SPEED);
			expect(drifter.angle).toBe(0);
			expect(drifter.spin).toBe(0);
		}
	});

	it('drifts in a straight line with nothing in the way', () => {
		const { drifter } = drift({ x: 100, y: 100, vx: 60, vy: -30, ...upright }, 0.5, sky, []);
		expect(drifter).toEqual({ x: 130, y: 85, vx: 60, vy: -30, ...upright });
	});

	it('bounces off the edges of the sky, keeping inside them', () => {
		const right = sky.width - HITBOX.left - HITBOX.width;
		const across = { x: right - 1, y: 100, vx: 80, vy: 0, ...upright };
		const { drifter } = drift(across, 0.05, sky, []);
		expect(drifter.x).toBe(right);
		expect(drifter.vx).toBe(-80);

		const top = -HITBOX.top;
		const up = drift({ x: 100, y: top + 1, vx: 0, vy: -80, ...upright }, 0.05, sky, []).drifter;
		expect(up.y).toBe(top);
		expect(up.vy).toBe(80);
	});

	it('bounces off a letter in her way across, and says she hit it', () => {
		const letter = { x: 200, y: 90, width: 30, height: 40 };
		const start = { x: 200 - HITBOX.left - HITBOX.width - 2, y: 80, vx: 80, vy: 0, ...upright };
		const { drifter, hits } = drift(start, 0.05, sky, [letter]);
		expect(hitboxOf(drifter).x + HITBOX.width).toBe(letter.x);
		expect(drifter.vx).toBe(-80);
		expect(hits).toEqual([{ index: 0, dx: 1, dy: 0, strength: 1 }]);
	});

	it('bounces off letters above her, every one she touches', () => {
		const line = [
			{ x: 100, y: 50, width: 30, height: 40 },
			{ x: 130, y: 50, width: 30, height: 40 },
			{ x: 400, y: 50, width: 30, height: 40 }
		];
		const start = { x: 100, y: 90 - HITBOX.top + 2, vx: 0, vy: -80, ...upright };
		const { drifter, hits } = drift(start, 0.05, sky, line);
		expect(hitboxOf(drifter).y).toBe(90);
		expect(drifter.vy).toBe(80);
		expect(hits).toEqual([
			{ index: 0, dx: 0, dy: -1, strength: 1 },
			{ index: 1, dx: 0, dy: -1, strength: 1 }
		]);
	});

	it('keeps her speed, and stays clear of the letters, however long she drifts', () => {
		const letters = Array.from({ length: 12 }, (_, index) => ({
			x: 60 + index * 34,
			y: 260,
			width: 30,
			height: 60
		}));
		let drifter = launchDrift(sky, () => 0.3);
		for (let second = 0; second < 60; second += 1) {
			drifter = run(drifter, 1, letters).drifter;
			expect(speedOf(drifter)).toBeCloseTo(DRIFT_SPEED);
			for (const letter of letters) {
				expect(overlapping(hitboxOf(drifter), letter)).toBe(false);
			}
		}
	});
});

function overlapping(a: Box, b: Box) {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe('an astronaut pushed by the pointer', () => {
	it('turns away from a still pointer she drifts into, at the same speed', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const { drifter } = drift(start, 0, sky, [], rightOf(start));
		expect(drifter.vx).toBeCloseTo(-80);
		expect(drifter.vy).toBeCloseTo(0);
		expect(drifter.spin).toBe(0);
	});

	it('pushed off at an angle, goes off at that angle', () => {
		const start = { x: 100, y: 100, vx: 0, vy: 80, ...upright };
		const hitbox = hitboxOf(start);
		// Just below her bottom left corner
		const pointer = { x: hitbox.x, y: hitbox.y + HITBOX.height + 2, vx: 0, vy: 0 };
		const { drifter } = drift(start, 0, sky, [], pointer);
		expect(drifter.vx).toBeGreaterThan(0);
		expect(drifter.vy).toBeLessThan(0);
		expect(speedOf(drifter)).toBeCloseTo(80);
	});

	it('carries on when a still pointer is behind her or out of reach', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const hitbox = hitboxOf(start);
		const behind = { x: hitbox.x - 5, y: hitbox.y + 10, vx: 0, vy: 0 };
		expect(drift(start, 0, sky, [], behind).drifter).toEqual(start);
		const far = { x: hitbox.x + HITBOX.width + 40, y: hitbox.y + 10, vx: 0, vy: 0 };
		expect(drift(start, 0, sky, [], far).drifter).toEqual(start);
	});

	it('is knocked on faster than the pointer was going, when it catches her up', () => {
		// Drifting away to the right, caught from behind by a pointer going faster
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const hitbox = hitboxOf(start);
		const pointer = { x: hitbox.x - 5, y: hitbox.y + HITBOX.height / 2, vx: 300, vy: 0 };
		const { drifter } = drift(start, 0, sky, [], pointer);
		expect(drifter.vx).toBeCloseTo(80 + 300 * PUSH);
		expect(drifter.vy).toBeCloseTo(0);
	});

	it('is left alone by a pointer following her more slowly', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const hitbox = hitboxOf(start);
		const pointer = { x: hitbox.x - 5, y: hitbox.y + HITBOX.height / 2, vx: 60, vy: 0 };
		expect(drift(start, 0, sky, [], pointer).drifter).toEqual(start);
	});

	it('swiped through off-centre, goes mostly the way of the swipe', () => {
		const start = { x: 400, y: 100, vx: 0, vy: 80, ...upright };
		const hitbox = hitboxOf(start);
		// Swiped leftwards across her, a little above her middle
		const y = hitbox.y + HITBOX.height / 2 - 20;
		const swiped = {
			from: { x: hitbox.x + HITBOX.width + 60, y },
			x: hitbox.x - 60,
			y,
			vx: -1200,
			vy: 0
		};
		const { drifter } = drift(start, 0, sky, [], swiped);
		expect(drifter.vx).toBeLessThan(0);
		expect(Math.abs(drifter.vx)).toBeGreaterThan(Math.abs(drifter.vy) * 5);
	});

	it('is pushed no faster than the pointer can send her', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const { drifter } = drift(start, 0, sky, [], rightOf(start, -5000));
		expect(speedOf(drifter)).toBeCloseTo(MAX_SPEED);
	});

	it('only tumbles when the pointer hits her fast enough', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const gentle = drift(start, 0, sky, [], rightOf(start, -(TUMBLE_SPEED - 50))).drifter;
		expect(gentle.spin).toBe(0);
		const hard = drift(start, 0, sky, [], rightOf(start, -(TUMBLE_SPEED + 50))).drifter;
		expect(hard.spin).not.toBe(0);
	});

	it('spins the way the pointer brushed past her', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		// Swiped up past her right side, and down past it
		const up = drift(start, 0, sky, [], rightOf(start, -200, -900)).drifter;
		const down = drift(start, 0, sky, [], rightOf(start, -200, 900)).drifter;
		expect(Math.sign(up.spin)).toBe(-Math.sign(down.spin));
	});

	it('slows back down to a drift and rights herself after a hard knock', () => {
		const start = { x: 400, y: 250, vx: 80, vy: 0, ...upright };
		const knocked = drift(start, 1 / 60, sky, [], rightOf(start, -1200, 400)).drifter;
		expect(speedOf(knocked)).toBeGreaterThan(1000);
		expect(knocked.spin).not.toBe(0);

		const later = run(knocked, 10).drifter;
		expect(speedOf(later)).toBeCloseTo(DRIFT_SPEED, 0);
		expect(later.spin).toBe(0);
		expect(later.angle).toBe(0);
	});

	it('is hit by a pointer that swept right past her between frames', () => {
		const start = { x: 100, y: 100, vx: 80, vy: 0, ...upright };
		const hitbox = hitboxOf(start);
		const middle = hitbox.y + HITBOX.height / 2;
		// From well to her left to well to her right, in one frame
		const swept = {
			from: { x: hitbox.x - 60, y: middle },
			x: hitbox.x + HITBOX.width + 60,
			y: middle,
			vx: 3000,
			vy: 0
		};
		const { drifter } = drift(start, 0, sky, [], swept);
		expect(drifter.spin).not.toBe(0);
		expect(speedOf(drifter)).toBeGreaterThan(DRIFT_SPEED);
	});

	it('is settled while drifting, not after a knock, and settled again a few seconds later', () => {
		const start = { x: 400, y: 250, vx: 80, vy: 0, ...upright };
		expect(settled(start)).toBe(true);
		const knocked = drift(start, 1 / 60, sky, [], rightOf(start, -1200)).drifter;
		expect(settled(knocked)).toBe(false);
		expect(settled(run(knocked, 1).drifter)).toBe(false);
		expect(settled(run(knocked, 5).drifter)).toBe(true);
	});

	it('flung hard, still never passes through a letter, and hits it harder', () => {
		const wall = { x: 300, y: 0, width: 4, height: sky.height };
		const start = { x: 100, y: 200, vx: MAX_SPEED, vy: 0, ...upright };
		// A long frame, which would carry her far past it in one go
		const { drifter, hits } = drift(start, 0.1, sky, [wall]);
		expect(hitboxOf(drifter).x + HITBOX.width).toBeLessThanOrEqual(wall.x);
		expect(drifter.vx).toBeLessThan(0);
		expect(hits[0].strength).toBeGreaterThan(10);
	});
});

describe('how fast the pointer is going', () => {
	/** Moves `every` milliseconds, `step` pixels right each time, `count` times */
	function moves(count: number, every: number, step: number) {
		let samples: PointerSample[] = [];
		for (let index = 0; index < count; index += 1) {
			samples = keepSamples(samples, { x: index * step, y: 0, time: index * every });
		}
		return samples;
	}

	it('measures it over its last few moves', () => {
		// A mouse reporting every 4 ms, 2 px at a time: 500 px/s
		const samples = moves(40, 4, 2);
		expect(pointerVelocity(samples, 160).vx).toBeCloseTo(500);
		// Keeping only the last few moves
		expect(samples.length).toBeLessThan(20);
	});

	it('makes nothing of two moves very close together', () => {
		const samples = keepSamples([{ x: 0, y: 0, time: 0 }], { x: 10, y: 0, time: 3 });
		expect(pointerVelocity(samples, 3)).toEqual({ vx: 0, vy: 0 });
	});

	it('counts it as still once it stops for a moment', () => {
		const samples = moves(20, 8, 10);
		const last = samples.at(-1)!.time;
		expect(pointerVelocity(samples, last + 10).vx).toBeGreaterThan(1000);
		expect(pointerVelocity(samples, last + STILL_AFTER + 1)).toEqual({ vx: 0, vy: 0 });
	});

	it('goes by how far it went, after a pause, not how quick the one move was', () => {
		// Still for half a second, then nudged along 5 px
		const samples = keepSamples([{ x: 0, y: 0, time: 0 }], { x: 5, y: 0, time: 500 });
		expect(pointerVelocity(samples, 500).vx).toBeCloseTo(10);
	});
});
