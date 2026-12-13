import { describe, expect, it } from 'vitest';
import {
	CURL_TIME,
	advance,
	curl,
	curled,
	earsTo,
	findHold,
	reeledTo,
	release,
	type Grapple
} from './grapple';

/** Moog: what it stands on is 32 wide, and the top of its head is 64 up */
const BODY = { width: 32, height: 64 };
const REACH = 130;
const MAX_X = 1000;
const from = { x: 300, y: 0 };

/** Run a grapple on in small steps until it's done, or for `seconds` */
function run(grapple: Grapple, seconds = 5) {
	let next: Grapple | null = grapple;
	const phases: string[] = [];
	for (let time = 0; next && time < seconds; time += 1 / 60) {
		if (phases.at(-1) !== next.phase) {
			phases.push(next.phase);
		}
		next = advance(next, 1 / 60, BODY);
	}
	return { last: next, phases };
}

describe('Moog’s ears', () => {
	it('curl up over a moment', () => {
		expect(curled(curl('up'))).toBe(0);
		expect(curled(advance(curl('up'), CURL_TIME / 2, BODY)!)).toBeCloseTo(0.5);
		expect(curled(advance(curl('up'), CURL_TIME * 2, BODY)!)).toBe(1);
	});

	it('catch the nearest ledge above, straight up', () => {
		const ledges = [
			{ left: 250, right: 400, height: 120 },
			{ left: 250, right: 400, height: 60 },
			{ left: 600, right: 700, height: 40 }
		];
		expect(findHold(from, 'up', ledges, REACH, MAX_X)).toEqual({ x: 300, y: 60 });
	});

	it('catch a ledge off to the side when aimed that way, and not otherwise', () => {
		const ledges = [{ left: 360, right: 420, height: 70 }];
		expect(findHold(from, 'right', ledges, REACH, MAX_X)).toEqual({ x: 370, y: 70 });
		expect(findHold(from, 'left', ledges, REACH, MAX_X)).toBeNull();
		expect(findHold(from, 'up', ledges, REACH, MAX_X)).toBeNull();
	});

	it('can’t reach too far, or bother with what’s barely above', () => {
		expect(findHold(from, 'up', [{ left: 250, right: 400, height: 200 }], REACH, MAX_X)).toBeNull();
		expect(findHold(from, 'up', [{ left: 250, right: 400, height: 4 }], REACH, MAX_X)).toBeNull();
		expect(
			findHold({ x: 300, y: 60 }, 'up', [{ left: 250, right: 400, height: 60 }], REACH, MAX_X)
		).toBeNull();
	});

	it('stay on the page', () => {
		const ledge = [{ left: -40, right: 1100, height: 60 }];
		expect(findHold({ x: 20, y: 0 }, 'left', ledge, REACH, MAX_X)?.x).toBe(0);
		expect(findHold({ x: MAX_X - 20, y: 0 }, 'right', ledge, REACH, MAX_X)?.x).toBe(MAX_X);
	});

	it('caught, shoot out, reel it up onto the ledge, and are done', () => {
		const hold = { x: 300, y: 60 };
		const shot = release(curl('up'), from, hold, REACH, BODY);
		expect(shot.tip).toEqual({ x: 316, y: 60 });
		const { last, phases } = run(shot);
		expect(last).toBeNull();
		expect(phases).toEqual(['reach', 'reel']);

		let reeling = shot;
		while (reeling.phase !== 'reel') {
			reeling = advance(reeling, 1 / 60, BODY)!;
		}
		expect(reeledTo(reeling, BODY)).toEqual(from);
		const ended = advance(reeling, 10, BODY);
		expect(ended).toBeNull();
		expect(reeledTo({ ...reeling, time: 10 }, BODY)).toEqual(hold);
	});

	it('missed, stretch as far as they go the way it aimed, then snap back', () => {
		const shot = release(curl('right'), from, null, REACH, BODY);
		expect(shot.tip.x).toBeGreaterThan(from.x + BODY.width / 2);
		expect(shot.tip.y).toBeGreaterThan(BODY.height);
		const { last, phases } = run(shot);
		expect(last).toBeNull();
		expect(phases).toEqual(['reach', 'retract']);
	});

	it('reach out from its head and come back to it', () => {
		const shot = release(curl('up'), from, null, REACH, BODY);
		const head = { x: from.x + BODY.width / 2, y: BODY.height };
		expect(earsTo(shot, from, BODY)).toEqual(head);
		const out = advance(shot, 10, BODY)!;
		expect(out.phase).toBe('retract');
		expect(earsTo(out, from, BODY)).toEqual(shot.tip);
		expect(earsTo(curl('up'), from, BODY)).toBeNull();
	});

	it('let go once its head’s been reeled up past what they caught', () => {
		const hold = { x: 300, y: 60 };
		const reeling = { ...release(curl('up'), from, hold, REACH, BODY), phase: 'reel' as const };
		expect(earsTo(reeling, from, BODY)).toBeNull();
		expect(earsTo(reeling, { x: 300, y: -20 }, BODY)).toEqual(reeling.tip);
	});
});
