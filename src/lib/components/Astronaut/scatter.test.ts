import { describe, expect, it } from 'vitest';
import { DRIFT_SPEED, type Box } from './drift';
import { SCATTER_SPEED, scatter, scatters } from './scatter';

const sky = { width: 1000, height: 600 };

/** A line of letters, 30 px wide each, across from x = 100 */
const line: Box[] = Array.from({ length: 20 }, (_, index) => ({
	x: 100 + index * 30,
	y: 300,
	width: 30,
	height: 40
}));
const all = line.map((_, index) => index);

/** A hit on the letter at `index`, going this way, this fast */
const hit = (index: number, speed: number, dx = 0, dy = -1) => ({
	index,
	dx,
	dy,
	strength: speed / DRIFT_SPEED
});

describe('scattering letters', () => {
	it('only happens when she hits them hard enough', () => {
		expect(scatters(hit(5, DRIFT_SPEED))).toBe(false);
		expect(scatters(hit(5, SCATTER_SPEED - 1))).toBe(false);
		expect(scatters(hit(5, SCATTER_SPEED))).toBe(true);
		expect(scatter(hit(5, SCATTER_SPEED - 1), line, all, sky)).toEqual([]);
	});

	it('sends the letter she hit and those near it flying, not those further off', () => {
		const flying = scatter(hit(10, 800), line, all, sky).map(({ index }) => index);
		expect(flying).toContain(10);
		expect(flying).toContain(9);
		expect(flying).toContain(11);
		expect(flying).not.toContain(0);
		expect(flying).not.toContain(19);
	});

	it('reaches further the faster she was going', () => {
		const slower = scatter(hit(10, SCATTER_SPEED), line, all, sky);
		const faster = scatter(hit(10, 1500), line, all, sky);
		expect(faster.length).toBeGreaterThan(slower.length);
	});

	it('sends them the way she was going, and apart from each other', () => {
		// Hitting them from below, going up
		const flying = scatter(hit(10, 1000, 0, -1), line, all, sky, () => 0.5);
		for (const letter of flying) {
			expect(letter.dy).toBeLessThan(0);
		}
		const left = flying.find(({ index }) => index === 8)!;
		const right = flying.find(({ index }) => index === 12)!;
		expect(left.dx).toBeLessThan(0);
		expect(right.dx).toBeGreaterThan(0);
	});

	it('throws them off the line she hit it along, not onto the rest of it', () => {
		// Crashing into the line from the right, going left
		const flying = scatter(hit(10, 1000, -1, 0), line, all, sky);
		for (const letter of flying) {
			// Off the line by more than a letter's height
			expect(Math.abs(letter.dy)).toBeGreaterThan(40);
		}
		// The one she hit and those ahead of her go on the way she was going
		for (const letter of flying.filter(({ index }) => index <= 10)) {
			expect(letter.dx).toBeLessThan(0);
		}
	});

	it('sends them spinning one way or the other', () => {
		const flying = scatter(hit(10, 1000), line, all, sky);
		for (const letter of flying) {
			expect(Math.abs(letter.turn)).toBeGreaterThanOrEqual(180);
		}
	});

	it('only scatters the letters that can be', () => {
		const flying = scatter(hit(10, 1000), line, [9, 10], sky).map(({ index }) => index);
		expect(flying.sort()).toEqual([10, 9].sort());
	});

	it('keeps them inside the sky', () => {
		// A letter right by the top edge, hit hard going up
		const edge = [{ x: 500, y: 10, width: 30, height: 40 }];
		const [flying] = scatter(hit(0, 1500, 0, -1), edge, [0], sky, () => 0.99);
		expect(edge[0].y + flying.dy).toBeGreaterThanOrEqual(0);
	});
});
