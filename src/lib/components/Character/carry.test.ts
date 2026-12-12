import { control, dropThrough, type CharacterState, type HeldKeys } from './character';
import { HEAD_HEIGHT, carry, cloudPlatform, hasRider, headPlatform, type Platform } from './carry';
import { CLOUD_HEIGHT, createCloud, type CloudState } from './cloud';
import { pikuniku, uno } from './characters';

const SIZE = 32;

function makeState(overrides: Partial<CharacterState> = {}): CharacterState {
	return {
		mode: 'idle',
		facing: 'right',
		x: 100,
		targetX: 100,
		elapsed: 0,
		duration: 10,
		y: 0,
		vy: 0,
		squash: 0,
		stretch: 0,
		grounded: true,
		...overrides
	};
}

/** Platforms for everyone's heads */
function heads(states: CharacterState[]): Platform[] {
	return states.map((state, index) => headPlatform(state, index, SIZE));
}

const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };

describe('riding on heads', () => {
	it('moves a rider along with whoever carries them', () => {
		const before = [makeState({ x: 100 }), makeState({ x: 104, y: HEAD_HEIGHT })];
		const after = [makeState({ x: 110, y: 5 }), before[1]];

		const [, rider] = carry(after, heads(before), heads(after), 500);

		expect(rider).toMatchObject({ x: 114, y: 5 + HEAD_HEIGHT, grounded: true });
	});

	it('shifts where a walking rider is heading too', () => {
		const before = [makeState({ x: 100 }), makeState({ x: 104, targetX: 200, y: HEAD_HEIGHT })];
		const after = [makeState({ x: 110 }), before[1]];

		expect(carry(after, heads(before), heads(after), 500)[1].targetX).toBe(210);
	});

	it('scoops up someone standing beside them when they jump', () => {
		const before = [makeState({ x: 100 }), makeState({ x: 110 })];
		const after = [makeState({ x: 100, y: 8, vy: 300, grounded: false }), before[1]];

		const [, rider] = carry(after, heads(before), heads(after), 500);

		expect(rider).toMatchObject({ y: 8 + HEAD_HEIGHT, grounded: true });
	});

	it("doesn't scoop up anyone off to the side, or in the air", () => {
		const jumper = makeState({ x: 100, y: 8, vy: 300, grounded: false });
		const aside = [makeState({ x: 100 }), makeState({ x: 140 })];
		const airborne = [makeState({ x: 100 }), makeState({ x: 110, y: 10, vy: 50, grounded: false })];

		expect(carry([jumper, aside[1]], heads(aside), heads([jumper, aside[1]]), 500)[1]).toBe(
			aside[1]
		);
		expect(
			carry([jumper, airborne[1]], heads(airborne), heads([jumper, airborne[1]]), 500)[1]
		).toBe(airborne[1]);
	});

	it('never carries anyone on their own head', () => {
		const before = [makeState({ x: 100, y: HEAD_HEIGHT })];
		const after = [makeState({ x: 120, y: HEAD_HEIGHT })];

		expect(carry(after, heads(before), heads(after), 500)[0].x).toBe(120);
	});

	it('keeps riders on the strip', () => {
		const before = [makeState({ x: 490 }), makeState({ x: 498, y: HEAD_HEIGHT })];
		const after = [makeState({ x: 499 }), before[1]];

		expect(carry(after, heads(before), heads(after), 500)[1].x).toBe(500);
	});

	it('knows when someone is riding', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 104, y: HEAD_HEIGHT })];

		expect(hasRider(states, headPlatform(states[0], 0, SIZE))).toBe(true);
		expect(hasRider(states, headPlatform(states[1], 1, SIZE))).toBe(false);
	});
});

describe('dropping off', () => {
	it('drops a rider through what they stand on, to fall to the floor below', () => {
		const rider = makeState({ x: 100, y: HEAD_HEIGHT });
		const dropped = dropThrough(rider);
		expect(dropped).toMatchObject({ grounded: false, vy: 0 });

		let state = dropped;
		const head = headPlatform(makeState({ x: 100 }), 0, SIZE);
		for (let t = 0; t < 1; t += 1 / 120) {
			state = control(state, uno, none, 1 / 120, 500, [head]);
		}
		expect(state).toMatchObject({ y: 0, grounded: true });
	});

	it('leaves anyone on the grass or in the air alone', () => {
		const standing = makeState();
		const falling = makeState({ y: 40, grounded: false, vy: -10 });
		expect(dropThrough(standing)).toBe(standing);
		expect(dropThrough(falling)).toBe(falling);
	});
});

describe('a lift for Uno', () => {
	const dt = 1 / 120;

	/** Step both, Pikuniku jumping on the first step, carrying Uno as they go */
	function ride(seconds: number, states: CharacterState[]) {
		let jump = true;
		for (let t = 0; t < seconds; t += dt) {
			const before = heads(states);
			const ledgesFor = (index: number) => before.filter((p) => p.carrier !== index);
			const moved = [
				control(states[0], pikuniku, { ...none, jump }, dt, 500, ledgesFor(0)),
				control(states[1], uno, none, dt, 500, ledgesFor(1))
			];
			jump = false;
			states = carry(moved, before, heads(moved), 500);
		}
		return states;
	}

	it("can't hop onto Pikuniku's head by itself", () => {
		expect(uno.jump.height).toBeLessThan(HEAD_HEIGHT);
	});

	it("rides Pikuniku's jump up and back down, still on his head", () => {
		const start = [makeState({ x: 100 }), makeState({ x: 108 })];

		const top = ride(pikuniku.jump.time / 2, start);
		expect(top[1].y).toBeGreaterThan(pikuniku.jump.height);

		const landed = ride(pikuniku.jump.time + 0.5, start);
		expect(landed[0]).toMatchObject({ y: 0, grounded: true });
		expect(landed[1]).toMatchObject({ y: HEAD_HEIGHT, grounded: true });
	});

	it('rides past an underline without stepping onto it', () => {
		const underline = { left: 0, right: 500, height: 80 };
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: HEAD_HEIGHT })];
		let jump = true;
		for (let t = 0; t < pikuniku.jump.time + 0.5; t += dt) {
			const before = heads(states);
			const ledgesFor = (index: number) => [
				underline,
				...before.filter((p) => p.carrier !== index)
			];
			const moved = [
				control(states[0], pikuniku, { ...none, jump }, dt, 500, ledgesFor(0)),
				control(states[1], uno, none, dt, 500, ledgesFor(1))
			];
			jump = false;
			states = carry(moved, before, heads(moved), 500);
		}

		expect(states[0].y).toBe(80);
		expect(states[1]).toMatchObject({ y: 80 + HEAD_HEIGHT, grounded: true });
	});

	it('is carried along when the carrier walks', () => {
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: HEAD_HEIGHT })];
		for (let t = 0; t < 1; t += dt) {
			const before = heads(states);
			const moved = [
				control(states[0], pikuniku, { ...none, right: true }, dt, 500, []),
				control(
					states[1],
					uno,
					none,
					dt,
					500,
					before.filter((p) => p.carrier !== 1)
				)
			];
			states = carry(moved, before, heads(moved), 500);
		}

		expect(states[0].x).toBeGreaterThan(110);
		expect(states[1]).toMatchObject({ x: states[0].x, y: HEAD_HEIGHT, grounded: true });
	});

	it('falls off after walking off the edge', () => {
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: HEAD_HEIGHT })];
		for (let t = 0; t < 4; t += dt) {
			const before = heads(states);
			const moved = [
				control(states[0], pikuniku, none, dt, 500, []),
				control(
					states[1],
					uno,
					{ ...none, right: true },
					dt,
					500,
					before.filter((p) => p.carrier !== 1)
				)
			];
			states = carry(moved, before, heads(moved), 500);
		}

		expect(states[1].x).toBeGreaterThan(132);
		expect(states[1]).toMatchObject({ y: 0, grounded: true });
	});
});

describe('riding the cloud', () => {
	const sky = { width: 500, height: 120 };
	/** Where feet on the grass are, down the sky */
	const ground = sky.height + 2;
	const CLOUD = 2;

	function makeCloud(overrides: Partial<CloudState> = {}): CloudState {
		// Bobbing at the middle of its swing, eyes open
		return { ...createCloud(sky, () => 0.5), time: 0, nextBlink: 5, ...overrides };
	}

	it('is a platform as high as the top of the cloud', () => {
		const platform = cloudPlatform(makeCloud({ x: 100, y: 20 }), CLOUD, ground, SIZE);

		expect(platform).toMatchObject({ carrier: CLOUD, height: ground - 22, bottom: ground - 57 });
		expect(platform.left).toBeLessThan(100);
		expect(platform.right).toBeGreaterThan(100);
	});

	it('scoops up someone it rises through from low down', () => {
		const lowest = sky.height - CLOUD_HEIGHT - 2;
		const uno = makeState({ x: 110 });
		const before = cloudPlatform(makeCloud({ x: 110, y: lowest }), CLOUD, ground, SIZE);
		const after = cloudPlatform(makeCloud({ x: 110, y: lowest - 1 }), CLOUD, ground, SIZE);

		expect(carry([uno], [before], [after], 500)[0]).toMatchObject({
			y: after.height,
			grounded: true
		});
	});

	it('picks up anyone it rises into while grabbing, not only from underneath', () => {
		const cloud = makeCloud({ x: 110, y: 40 });
		const before = cloudPlatform(cloud, CLOUD, ground, SIZE);
		const after = cloudPlatform({ ...cloud, y: 39 }, CLOUD, ground, SIZE);
		// Their head pokes into the bottom of the cloud
		const pikuniku = makeState({ x: 110, y: before.bottom - HEAD_HEIGHT + 4 });

		expect(carry([pikuniku], [before], [after], 500)[0]).toBe(pikuniku);
		expect(carry([pikuniku], [before], [after], 500, CLOUD)[0]).toMatchObject({
			y: after.height,
			grounded: true
		});
	});

	it('carries riders as it floats', () => {
		const before = cloudPlatform(makeCloud({ x: 100, y: 30 }), CLOUD, ground, SIZE);
		const after = cloudPlatform(makeCloud({ x: 103, y: 28 }), CLOUD, ground, SIZE);
		const rider = makeState({ x: 100, y: before.height });

		expect(carry([rider], [before], [after], 500)[0]).toMatchObject({
			x: 103,
			y: before.height + 2
		});
	});
});
