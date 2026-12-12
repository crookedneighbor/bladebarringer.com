import {
	BOB,
	CLOUD_HEIGHT,
	CLOUD_WIDTH,
	CONTROLLED_DRIFT_SPEED,
	aimRain,
	approach,
	bobOffset,
	chatHover,
	cloudFrame,
	cloudKeyFor,
	controlCloud,
	createCloud,
	isSoaked,
	rainHeight,
	releaseCloud,
	startRain,
	step,
	wantsToRain,
	type CloudKeys,
	type CloudState,
	CARRY_STAMINA,
	isTired,
	sink,
	TIRED_SINK_SPEED,
	tire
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
		wet: 0,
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
		// Worn out, it shows its tired face instead
		expect(cloudFrame(makeCloud(), true)).toBe(5);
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

		expect(isSoaked(run(state, 0.7))).toBe(false);
		expect(isSoaked(run(state, 1.5))).toBe(true);
	});

	it('starts soaking afresh when the rain lands on something new', () => {
		const soaked = run(startRain(makeCloud(), 60), 1.5);

		expect(isSoaked(aimRain(soaked, 60, false))).toBe(true);
		expect(isSoaked(aimRain(soaked, 80, true))).toBe(false);
	});

	it('waits a while before the next shower', () => {
		const state = run(startRain(makeCloud(), 60), 4);

		expect(state.mode).toBe('float');
		expect(wantsToRain(state, dt, () => 0)).toBe(false);
	});
});

describe('steering', () => {
	const none: CloudKeys = { left: false, right: false, up: false, down: false, rain: false };

	function steer(state: CloudState, keys: Partial<CloudKeys>, seconds: number) {
		let next = state;
		for (let t = 0; t < seconds; t += dt) {
			next = controlCloud(next, { ...none, ...keys }, dt, sky);
		}
		return next;
	}

	it('maps arrow keys, WASD, Shift and Space', () => {
		expect(cloudKeyFor('ArrowUp')).toBe('up');
		expect(cloudKeyFor('a')).toBe('left');
		// Holding Shift turns letters into capitals
		expect(cloudKeyFor('D')).toBe('right');
		expect(cloudKeyFor('Shift')).toBe('rain');
		expect(cloudKeyFor(' ')).toBe('rain');
		expect(cloudKeyFor('Enter')).toBeUndefined();
	});

	it('floats where the keys say, a little faster than it drifts on its own', () => {
		const state = makeCloud({ x: 200, y: 150 });

		expect(steer(state, { left: true }, 1).x).toBeCloseTo(200 - CONTROLLED_DRIFT_SPEED, 0);
		expect(steer(state, { up: true }, 1).y).toBeCloseTo(150 - CONTROLLED_DRIFT_SPEED, 0);
		expect(steer(state, { down: true }, 1).y).toBeCloseTo(150 + CONTROLLED_DRIFT_SPEED, 0);
		expect(CONTROLLED_DRIFT_SPEED).toBeGreaterThan(12);
	});

	it('turns to face the way it is steered', () => {
		expect(steer(makeCloud({ x: 200 }), { left: true }, 0.1).facing).toBe('left');
		expect(steer(makeCloud({ x: 200, facing: 'left' }), { up: true }, 0.1).facing).toBe('left');
	});

	it('holds still when no keys are held', () => {
		const state = steer(makeCloud({ targetX: 400 }), {}, 1);

		expect(state).toMatchObject({ x: 100, y: 100 });
	});

	it('stays in the sky', () => {
		expect(inSky(steer(makeCloud({ x: 10, y: 10 }), { left: true, up: true }, 5))).toBe(true);
		expect(inSky(steer(makeCloud({ x: 540, y: 250 }), { right: true, down: true }, 5))).toBe(true);
	});

	it('rains for as long as Shift is held, staying in place', () => {
		const raining = steer(makeCloud({ x: 200, y: 150 }), { rain: true, right: true, up: true }, 5);

		expect(raining).toMatchObject({ mode: 'rain', x: 200, y: 150 });
	});

	it('stops raining when Shift is let go', () => {
		const raining = steer(makeCloud(), { rain: true }, 1);

		expect(steer(raining, {}, dt).mode).toBe('release');
		expect(steer(raining, {}, 0.5).mode).toBe('float');
	});

	it('stops raining when let go of', () => {
		const raining = steer(makeCloud(), { rain: true }, 1);

		expect(releaseCloud(raining).mode).toBe('release');
		expect(releaseCloud(makeCloud()).mode).toBe('float');
	});
});

describe('chatting', () => {
	it('hovers beside a character, on the side it comes from', () => {
		const fromLeft = chatHover(makeCloud({ x: 100 }), 300, 32, 290, sky);
		const fromRight = chatHover(makeCloud({ x: 500 }), 300, 32, 290, sky);

		expect(fromLeft.x + CLOUD_WIDTH).toBeLessThanOrEqual(300);
		expect(fromRight.x).toBeGreaterThanOrEqual(332);
		// Just above the ground they stand on
		expect(fromLeft.y + CLOUD_HEIGHT).toBeLessThan(290);
		expect(fromLeft.y + CLOUD_HEIGHT).toBeGreaterThan(270);
	});

	it('goes round the other side when there is no room', () => {
		const spot = chatHover(makeCloud({ x: 0 }), 10, 32, 290, sky);

		expect(spot.x).toBeGreaterThanOrEqual(42);
	});

	it('floats over to its spot, then faces the character', () => {
		const spot = { x: 300, y: 200 };
		let state = makeCloud({ x: 100, y: 100 });
		for (let t = 0; t < 10; t += dt) {
			state = approach(state, spot, 250, dt, sky);
		}

		expect(state).toMatchObject({ x: 300, y: 200, facing: 'left' });
	});
});

describe('tiring while carrying someone', () => {
	it('tires while carrying, until too tired to rise', () => {
		let stamina = CARRY_STAMINA;
		for (let t = 0; t < CARRY_STAMINA - 0.5; t += 0.1) {
			stamina = tire(stamina, true, 0.1);
		}
		expect(isTired(stamina)).toBe(false);
		stamina = tire(stamina, true, 1);
		expect(stamina).toBe(0);
		expect(isTired(stamina)).toBe(true);
	});

	it('sinks slowly while tired, but not out of the sky', () => {
		const cloud = { ...createCloud(sky), y: 100, targetY: 100 };

		expect(sink(cloud, 1, sky).y).toBe(100 + TIRED_SINK_SPEED);
		expect(sink(cloud, 1000, sky).y).toBe(sink(cloud, 2000, sky).y);
	});

	it('gets its strength back once it puts them down, up to full', () => {
		expect(isTired(tire(0, false, 0.1))).toBe(false);
		expect(tire(0, false, 100)).toBe(CARRY_STAMINA);
	});
});
