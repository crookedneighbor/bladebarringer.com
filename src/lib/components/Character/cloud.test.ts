import {
	BOB,
	CLOUD_HEIGHT,
	CLOUD_WIDTH,
	bobOffset,
	cloudFrame,
	createCloud,
	rainHeight,
	startRain,
	step,
	wantsToRain,
	type CloudState
} from './cloud';

const sky = { width: 600, height: 300 };
const dt = 1 / 120;

function run(state: CloudState, seconds: number, random: () => number = Math.random) {
	let next = state;
	for (let t = 0; t < seconds; t += dt) {
		next = step(next, dt, sky, random);
	}
	return next;
}

function makeCloud(overrides: Partial<CloudState> = {}): CloudState {
	return {
		mode: 'float',
		facing: 'right',
		x: 100,
		y: 100,
		targetX: 100,
		targetY: 100,
		elapsed: 0,
		time: 0,
		nextBlink: 10,
		cooldown: 0,
		rainLength: 0,
		soaked: false,
		...overrides
	};
}

function inSky(state: CloudState) {
	return (
		state.x >= 0 &&
		state.x <= sky.width - CLOUD_WIDTH &&
		state.y - BOB >= 0 &&
		state.y + CLOUD_HEIGHT + BOB <= sky.height
	);
}

describe('createCloud', () => {
	it('starts somewhere in the sky', () => {
		expect(inSky(createCloud(sky, () => 0))).toBe(true);
		expect(inSky(createCloud(sky, () => 0.99))).toBe(true);
	});
});

describe('floating', () => {
	it('drifts toward where it is heading', () => {
		const next = run(makeCloud({ targetX: 200 }), 1);

		expect(next.x).toBeGreaterThan(100);
		expect(next.y).toBe(100);
	});

	it('turns to face the way it drifts', () => {
		// Reaches its target straight away, then heads for x = 0, to the left
		const left = step(makeCloud(), dt, sky, () => 0);

		expect(left.facing).toBe('left');
	});

	it("doesn't turn around for a drift that's mostly up or down", () => {
		// x = 0 is less than a few pixels away
		const next = step(makeCloud({ x: 2, targetX: 2 }), dt, sky, () => 0);

		expect(next.facing).toBe('right');
	});

	it('never leaves the sky, even while bobbing', () => {
		let state = createCloud(sky);
		for (let i = 0; i < 60 * 120; i++) {
			state = step(state, dt, sky);
			expect(inSky(state)).toBe(true);
		}
	});

	it('moves back into the sky if it shrinks', () => {
		const next = step(makeCloud({ x: 590, y: 290 }), dt, sky);

		expect(inSky(next)).toBe(true);
	});

	it('bobs a couple of pixels at most', () => {
		for (let time = 0; time < 10; time += 0.1) {
			expect(Math.abs(bobOffset(makeCloud({ time })))).toBeLessThanOrEqual(BOB);
		}
	});
});

describe('blinking', () => {
	it('blinks briefly, now and then', () => {
		expect(cloudFrame(makeCloud())).toBe(0);
		expect(cloudFrame(makeCloud({ nextBlink: -0.05 }))).toBe(1);
	});

	it('opens its eyes again and waits for the next blink', () => {
		const next = run(makeCloud({ nextBlink: 0 }), 0.3);

		expect(cloudFrame(next)).toBe(0);
		expect(next.nextBlink).toBeGreaterThan(1);
	});
});

describe('raining', () => {
	it('only feels like raining while floating, and not too soon after the last shower', () => {
		const always = () => 0;

		expect(wantsToRain(makeCloud(), dt, always)).toBe(true);
		expect(wantsToRain(makeCloud({ cooldown: 1 }), dt, always)).toBe(false);
		expect(wantsToRain(makeCloud({ mode: 'rain' }), dt, always)).toBe(false);
		expect(wantsToRain(makeCloud(), dt, () => 0.99)).toBe(false);
	});

	it('frowns, squeezes, rains, then lets go', () => {
		let state = startRain(makeCloud(), 60);
		const frames = [cloudFrame(state)];
		for (let i = 0; i < 5 * 120; i++) {
			state = step(state, dt, sky);
			if (frames.at(-1) !== cloudFrame(state)) {
				frames.push(cloudFrame(state));
			}
		}

		expect(frames.slice(0, 5)).toEqual([2, 3, 4, 3, 0]);
	});

	it('stays put while it rains', () => {
		const state = run(startRain(makeCloud({ targetX: 300 }), 60), 1);

		expect(state).toMatchObject({ mode: 'rain', x: 100, y: 100 });
	});

	it('lets the rain fall down to the letter, no further', () => {
		const raining = { ...startRain(makeCloud(), 60), mode: 'rain' as const };

		expect(rainHeight({ ...raining, elapsed: 0.1 })).toBeGreaterThan(0);
		expect(rainHeight({ ...raining, elapsed: 0.1 })).toBeLessThan(60);
		expect(rainHeight({ ...raining, elapsed: 2 })).toBe(60);
		expect(rainHeight(makeCloud())).toBe(0);
	});

	it('soaks the letter once the rain has reached it for a moment', () => {
		const state = startRain(makeCloud(), 60);

		expect(run(state, 0.7).soaked).toBe(false);
		expect(run(state, 1.5).soaked).toBe(true);
	});

	it('waits a while before the next shower', () => {
		const state = run(startRain(makeCloud(), 60), 4);

		expect(state.mode).toBe('float');
		expect(wantsToRain(state, dt, () => 0)).toBe(false);
	});
});
