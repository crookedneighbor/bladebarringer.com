import { describe, expect, it } from 'vitest';
import {
	ASTRONAUT_HEIGHT,
	ASTRONAUT_WIDTH,
	carryTo,
	catchFlight,
	fly,
	isGone,
	launch,
	positionOf
} from './flight';

const sky = { width: 1000, height: 400 };

/** Fly for `seconds`, in small steps */
function run(flight: ReturnType<typeof launch>, seconds: number) {
	let next = flight;
	for (let time = 0; time < seconds; time += 1 / 60) {
		next = fly(next, 1 / 60);
	}
	return next;
}

describe('an astronaut flight', () => {
	it('starts out of sight on one side and flies out the other', () => {
		const rightward = launch(0, sky, null, () => 0.9);
		expect(rightward.leftward).toBe(false);
		expect(rightward.x).toBe(-ASTRONAUT_WIDTH);
		expect(isGone(rightward, sky.width)).toBe(false);
		expect(isGone(run(rightward, 6), sky.width)).toBe(true);

		const leftward = launch(1, sky, null, () => 0.1);
		expect(leftward.leftward).toBe(true);
		expect(leftward.x).toBe(sky.width);
		expect(isGone(run(leftward, 6), sky.width)).toBe(true);
	});

	it('wanders past somewhere in the top part of the sky', () => {
		for (const roll of [0, 0.5, 0.99]) {
			const flight = launch(0, sky, null, () => roll);
			expect(flight.y).toBeGreaterThanOrEqual(0);
			expect(flight.y).toBeLessThanOrEqual(sky.height * 0.6);
			// Never swaying up out of the top of the sky, even drifting up as far as it goes
			expect(flight.y - flight.sway / 2).toBeGreaterThanOrEqual(0);
			expect(
				flight.y + flight.vy * (sky.width / Math.abs(flight.vx)) - flight.sway / 2
			).toBeGreaterThanOrEqual(0);
		}
	});

	it('sways up and down along the way', () => {
		const flight = launch(0, { ...sky, width: 100000 }, null, () => 0.5);
		const heights = [0.3, 0.9, 1.5, 2.1].map((time) => {
			const next = run(flight, time);
			return positionOf(next).y - next.y;
		});
		expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(10);
	});

	it('aimed at a height, flies level and quickly through it', () => {
		const flight = launch(0, sky, 200, () => 0.9);
		expect(flight.aimed).toBe(true);
		expect(flight.y + ASTRONAUT_HEIGHT / 2).toBe(200);
		expect(flight.vy).toBe(0);
		expect(isGone(run(flight, 2.6), sky.width)).toBe(true);
	});

	it('caught, it goes where it’s carried, then flies on from there without jumping', () => {
		const flying = run(
			launch(0, sky, null, () => 0.9),
			1
		);
		const caught = carryTo(catchFlight(flying, 2), { x: 300, y: 150 });
		expect(positionOf(caught)).toEqual({ x: 300, y: 150 });

		const stillHeld = fly(caught, 1);
		expect(positionOf(stillHeld)).toEqual({ x: 300, y: 150 });

		const letGo = fly(stillHeld, 1.01);
		expect(letGo.held).toBe(0);
		expect(positionOf(letGo).x).toBe(300);
		expect(positionOf(letGo).y).toBeCloseTo(150);
		expect(positionOf(fly(letGo, 0.1)).x).toBeGreaterThan(300);
	});

	it('can only be caught once a flight', () => {
		const once = fly(catchFlight(launch(0, sky), 0.5), 1);
		expect(once.held).toBe(0);
		expect(catchFlight(once, 2).held).toBe(0);
	});

	it('isn’t carried anywhere unless it’s held', () => {
		const flight = launch(0, sky);
		expect(carryTo(flight, { x: 300, y: 150 })).toBe(flight);
	});
});
