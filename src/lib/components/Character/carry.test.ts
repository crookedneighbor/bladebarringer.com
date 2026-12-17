import { control, dropThrough, type CharacterState, type HeldKeys } from './character';
import {
	HEAD_HEIGHT,
	RIDE_HEIGHT,
	carry,
	cloudPlatform,
	findGrabbable,
	grab,
	GRAB_REACH,
	hangFrom,
	hasRider,
	headPlatform,
	isRightAbove,
	pickUpFrom,
	type Platform
} from './carry';
import { createCloud, type CloudState } from './cloud';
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
		const before = [makeState({ x: 100 }), makeState({ x: 104, y: RIDE_HEIGHT })];
		const after = [makeState({ x: 110, y: 5 }), before[1]];

		const [, rider] = carry(after, heads(before), heads(after), 500);

		expect(rider).toMatchObject({ x: 114, y: 5 + RIDE_HEIGHT, grounded: true });
	});

	it('shifts where a walking rider is heading too', () => {
		const before = [makeState({ x: 100 }), makeState({ x: 104, targetX: 200, y: RIDE_HEIGHT })];
		const after = [makeState({ x: 110 }), before[1]];

		expect(carry(after, heads(before), heads(after), 500)[1].targetX).toBe(210);
	});

	it("doesn't scoop up anyone by jumping up into them", () => {
		const before = [makeState({ x: 100 }), makeState({ x: 110 })];
		const after = [makeState({ x: 100, y: 8, vy: 300, grounded: false }), before[1]];

		expect(carry(after, heads(before), heads(after), 500)[1]).toBe(before[1]);
	});

	it('never carries anyone on their own head', () => {
		const before = [makeState({ x: 100, y: RIDE_HEIGHT })];
		const after = [makeState({ x: 120, y: RIDE_HEIGHT })];

		expect(carry(after, heads(before), heads(after), 500)[0].x).toBe(120);
	});

	it('keeps riders on the strip', () => {
		const before = [makeState({ x: 490 }), makeState({ x: 498, y: RIDE_HEIGHT })];
		const after = [makeState({ x: 499 }), before[1]];

		expect(carry(after, heads(before), heads(after), 500)[1].x).toBe(500);
	});

	it('knows when someone is riding', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 104, y: RIDE_HEIGHT })];

		expect(hasRider(states, headPlatform(states[0], 0, SIZE))).toBe(true);
		expect(hasRider(states, headPlatform(states[1], 1, SIZE))).toBe(false);
	});
});

describe('picking someone up', () => {
	it('swaps places with whoever they stand on, who ends up on their head', () => {
		const states = [makeState({ x: 100, y: 20 }), makeState({ x: 110, y: 20 + RIDE_HEIGHT })];

		const [below, picker] = pickUpFrom(states, 1, 0);

		expect(picker).toMatchObject({ x: 100, y: 20, grounded: true });
		expect(below).toMatchObject({ x: 100, y: 20 + RIDE_HEIGHT, grounded: true });
		// And then they ride along on the picker's head
		const moved = [below, { ...picker, x: 140 }];
		expect(carry(moved, heads([below, picker]), heads(moved), 500)[0].x).toBe(140);
	});
});

describe('grabbing someone close by', () => {
	it('finds the nearest one on the same ground within reach', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 130 }), makeState({ x: 120 })];

		expect(findGrabbable(states, 0, null)).toBe(2);
	});

	it("doesn't reach someone too far, up on a ledge, in the air or not free", () => {
		const far = [makeState({ x: 100 }), makeState({ x: 100 + GRAB_REACH + 1 })];
		const above = [makeState({ x: 100 }), makeState({ x: 110, y: 40 })];
		const jumping = [makeState({ x: 100 }), makeState({ x: 110, grounded: false, vy: 200 })];
		const near = [makeState({ x: 100 }), makeState({ x: 110 })];

		expect(findGrabbable(far, 0, null)).toBeNull();
		expect(findGrabbable(above, 0, null)).toBeNull();
		expect(findGrabbable(jumping, 0, null)).toBeNull();
		expect(findGrabbable(near, 0, null, () => false)).toBeNull();
	});

	it('can grab someone asleep', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 110, mode: 'asleep' })];

		expect(findGrabbable(states, 0, null)).toBe(1);
	});

	it('keeps someone in reach a little further off once they are', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 100 + GRAB_REACH + 4 })];

		expect(findGrabbable(states, 0, null)).toBeNull();
		expect(findGrabbable(states, 0, 1)).toBe(1);
	});

	it("puts them on the picker's head, to ride along", () => {
		const states = [makeState({ x: 100, y: 20 }), makeState({ x: 130, y: 20 })];

		const grabbed = grab(states, 0, 1);

		expect(grabbed[0]).toBe(states[0]);
		expect(grabbed[1]).toMatchObject({ x: 100, y: 20 + RIDE_HEIGHT, grounded: true });
		const moved = [{ ...grabbed[0], x: 150 }, grabbed[1]];
		expect(carry(moved, heads(grabbed), heads(moved), 500)[1].x).toBe(150);
	});
});

describe("a character's own ride height", () => {
	it('puts riders at that height on their head, picked up or grabbed', () => {
		const states = [makeState({ x: 100, y: 0 }), makeState({ x: 120, y: 0 })];

		expect(headPlatform(states[0], 0, SIZE, 20).height).toBe(20);
		expect(grab(states, 0, 1, 20)[1].y).toBe(20);
		const standing = [states[0], makeState({ x: 100, y: 20 })];
		expect(pickUpFrom(standing, 1, 0, 20)[0].y).toBe(20);
	});
});

describe('hanging from the cloud', () => {
	it('hangs them in the middle of its underside, head tucked up into it', () => {
		const cloud = cloudPlatform(createCloud({ width: 600, height: 400 }), 2, 400, SIZE);

		const hung = hangFrom(makeState({ x: 0 }), cloud);

		expect(hung.x).toBe((cloud.left + cloud.right) / 2);
		expect(hung.y + HEAD_HEIGHT).toBeGreaterThan(cloud.bottom);
		expect(hung.y + HEAD_HEIGHT - cloud.bottom).toBeLessThan(8);
		expect(hung.grounded).toBe(false);
	});
});

describe('dropping off', () => {
	it('drops a rider through what they stand on, to fall to the floor below', () => {
		const rider = makeState({ x: 100, y: RIDE_HEIGHT });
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

	it("rides Pikuniku's jump up and back down, still on his head", () => {
		const start = [makeState({ x: 100 }), makeState({ x: 108, y: RIDE_HEIGHT })];

		const top = ride(pikuniku.jump.time / 2, start);
		expect(top[1].y).toBeGreaterThan(pikuniku.jump.height);

		const landed = ride(pikuniku.jump.time + 0.5, start);
		expect(landed[0]).toMatchObject({ y: 0, grounded: true });
		expect(landed[1]).toMatchObject({ y: RIDE_HEIGHT, grounded: true });
	});

	it('rides past an underline without stepping onto it', () => {
		const underline = { left: 0, right: 500, height: 80 };
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: RIDE_HEIGHT })];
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
		expect(states[1]).toMatchObject({ y: 80 + RIDE_HEIGHT, grounded: true });
	});

	it('is carried along when the carrier walks', () => {
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: RIDE_HEIGHT })];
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
		expect(states[1]).toMatchObject({ x: states[0].x, y: RIDE_HEIGHT, grounded: true });
	});

	it('falls off after walking off the edge', () => {
		let states = [makeState({ x: 100 }), makeState({ x: 100, y: RIDE_HEIGHT })];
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
	const sky = { width: 500, height: 200 };
	/** Where feet on the grass are, down the sky */
	const ground = sky.height + 2;
	const CLOUD = 2;

	function makeCloud(overrides: Partial<CloudState> = {}): CloudState {
		// Bobbing at the middle of its swing, eyes open
		return { ...createCloud(sky, () => 0.5), time: 0, nextBlink: 5, ...overrides };
	}

	it('is a platform as high as the top of the cloud', () => {
		const platform = cloudPlatform(makeCloud({ x: 100, y: 20 }), CLOUD, ground, SIZE);

		expect(platform).toMatchObject({ carrier: CLOUD, height: ground - 24, bottom: ground - 94 });
		expect(platform.left).toBeLessThan(100);
		expect(platform.right).toBeGreaterThan(100);
	});

	it("doesn't pick up anyone it rises into", () => {
		const cloud = makeCloud({ x: 110, y: 40 });
		const before = cloudPlatform(cloud, CLOUD, ground, SIZE);
		const after = cloudPlatform({ ...cloud, y: 39 }, CLOUD, ground, SIZE);
		const pikuniku = makeState({ x: 110, y: before.bottom - HEAD_HEIGHT + 4 });

		expect(carry([pikuniku], [before], [after], 500)[0]).toBe(pikuniku);
	});

	it('picks up someone when hovering right on top of them', () => {
		const platform = cloudPlatform(makeCloud({ x: 100, y: 0 }), CLOUD, ground, SIZE);
		const under = makeState({ x: 110, y: platform.bottom - HEAD_HEIGHT - 4 });
		const farBelow = makeState({ x: 110, y: 0 });
		const aside = makeState({ x: 300, y: under.y });

		expect(isRightAbove(under, platform)).toBe(true);
		expect(isRightAbove(farBelow, platform)).toBe(false);
		expect(isRightAbove(aside, platform)).toBe(false);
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
