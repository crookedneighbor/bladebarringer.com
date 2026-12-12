import {
	JUMP_STRETCH_TIME,
	LANDING_SQUASH_TIME,
	JUMP_HEIGHT,
	JUMP_TIME,
	CONTROLLED_WALK_SPEED,
	FRAME_COUNTS,
	ROWS,
	SLEEP_LOOP_FPS,
	WALK_FPS,
	WALK_SPEED,
	control,
	controlKeyFor,
	createUno,
	frameFor,
	isAirborne,
	shapeFor,
	releaseControl,
	step,
	type HeldKeys,
	type UnoState
} from './uno';

// Run many small steps, the way the animation loop does
function run(
	state: UnoState,
	seconds: number,
	advance: (state: UnoState, dt: number) => UnoState
): UnoState {
	const dt = 1 / 120;
	for (let t = 0; t < seconds; t += dt) {
		state = advance(state, dt);
	}
	return state;
}

function makeState(overrides: Partial<UnoState> = {}): UnoState {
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
		...overrides
	};
}

// Returns each value in turn, repeating the last one
function sequence(...values: number[]) {
	let i = 0;
	return () => values[Math.min(i++, values.length - 1)];
}

describe('createUno', () => {
	it('starts idle somewhere on the strip', () => {
		const uno = createUno(500, () => 0.5);

		expect(uno.mode).toBe('idle');
		expect(uno.x).toBe(250);
	});
});

describe('step', () => {
	it('walks toward the target at walking speed', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 300 });

		const next = step(state, 1, 500);

		expect(next.x).toBe(100 + WALK_SPEED);
		expect(next.mode).toBe('walk');
	});

	it('walks left when the target is to the left', () => {
		const state = makeState({ mode: 'walk', facing: 'left', x: 300, targetX: 100 });

		expect(step(state, 1, 500).x).toBe(300 - WALK_SPEED);
	});

	it('stops and idles at the target when it does not fall asleep', () => {
		const state = makeState({ mode: 'walk', x: 290, targetX: 300 });

		const next = step(state, 1, 500, () => 0.9);

		expect(next.x).toBe(300);
		expect(next.mode).toBe('idle');
	});

	it('sometimes falls asleep at the end of a walk', () => {
		const state = makeState({ mode: 'walk', x: 290, targetX: 300 });

		expect(step(state, 1, 500, () => 0).mode).toBe('fallAsleep');
	});

	it('goes from falling asleep, to asleep, to waking up, to idle', () => {
		let state = makeState({ mode: 'fallAsleep', duration: 1 });

		state = step(state, 1, 500, () => 0);
		expect(state.mode).toBe('asleep');

		state = step(state, state.duration, 500, () => 0);
		expect(state.mode).toBe('wakeUp');

		state = step(state, state.duration, 500, () => 0);
		expect(state.mode).toBe('idle');
	});

	it('starts a walk after idling, facing the way it is going', () => {
		const state = makeState({ x: 400, duration: 1 });

		const next = step(state, 1, 500, () => 0.1);

		expect(next.mode).toBe('walk');
		expect(next.targetX).toBe(50);
		expect(next.facing).toBe('left');
	});

	it('takes a longer walk instead of a tiny one', () => {
		const state = makeState({ x: 100, duration: 1 });

		// 0.21 * 500 = 105, only 5px away
		const next = step(state, 1, 500, sequence(0.21));

		expect(Math.abs(next.targetX - next.x)).toBeGreaterThanOrEqual(48);
	});

	it('stays on screen when the strip gets narrower', () => {
		const state = makeState({ mode: 'walk', x: 800, targetX: 900 });

		const next = step(state, 0, 300);

		expect(next.x).toBeLessThanOrEqual(300);
		expect(next.targetX).toBeLessThanOrEqual(300);
	});
});

describe('frameFor', () => {
	it('uses the idle row for the way it faces', () => {
		expect(frameFor(makeState({ facing: 'left' })).row).toBe(ROWS.idleLeft);
		expect(frameFor(makeState({ facing: 'right' })).row).toBe(ROWS.idleRight);
	});

	it('cycles through the walk frames', () => {
		const frame = frameFor(makeState({ mode: 'walk', facing: 'left', elapsed: 3 / WALK_FPS }));

		expect(frame).toEqual({ row: ROWS.walkLeft, column: 3, mirror: false });
	});

	it('loops walk frames back to the start', () => {
		const frame = frameFor(makeState({ mode: 'walk', elapsed: FRAME_COUNTS.walk / WALK_FPS }));

		expect(frame.column).toBe(0);
	});

	it('falls asleep through the first sleep frames, stopping before the last two', () => {
		expect(frameFor(makeState({ mode: 'fallAsleep', elapsed: 0 })).column).toBe(0);
		expect(frameFor(makeState({ mode: 'fallAsleep', elapsed: 10 })).column).toBe(3);
	});

	it('alternates the last two sleep frames while asleep', () => {
		const asleepAt = (elapsed: number) => frameFor(makeState({ mode: 'asleep', elapsed })).column;

		expect(asleepAt(0)).toBe(4);
		expect(asleepAt(1 / SLEEP_LOOP_FPS)).toBe(5);
		expect(asleepAt(2 / SLEEP_LOOP_FPS)).toBe(4);
	});

	it('mirrors the sleep frames when facing right', () => {
		expect(frameFor(makeState({ mode: 'asleep', facing: 'right' }))).toEqual({
			row: ROWS.sleep,
			column: 4,
			mirror: true
		});
	});

	it('plays the falling asleep frames in reverse when waking up', () => {
		expect(frameFor(makeState({ mode: 'wakeUp', elapsed: 0 })).column).toBe(3);
		expect(frameFor(makeState({ mode: 'wakeUp', elapsed: 10 })).column).toBe(0);
	});
});

describe('controlKeyFor', () => {
	it('maps arrows and WASD keys to controls', () => {
		expect(controlKeyFor('ArrowLeft')).toBe('left');
		expect(controlKeyFor('a')).toBe('left');
		expect(controlKeyFor('D')).toBe('right');
		expect(controlKeyFor('ArrowDown')).toBe('sleep');
		expect(controlKeyFor('s')).toBe('sleep');
		expect(controlKeyFor('ArrowUp')).toBe('jump');
		expect(controlKeyFor('w')).toBe('jump');
	});

	it('ignores other keys', () => {
		expect(controlKeyFor('q')).toBeUndefined();
		expect(controlKeyFor('toString')).toBeUndefined();
	});
});

describe('control', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };

	it('walks in the held direction', () => {
		const next = control(makeState({ x: 100 }), { ...none, left: true }, 1, 500);

		expect(next).toMatchObject({ mode: 'walk', facing: 'left', x: 100 - CONTROLLED_WALK_SPEED });
	});

	it('stands still when both directions are held', () => {
		const next = control(makeState({ x: 100 }), { ...none, left: true, right: true }, 1, 500);

		expect(next).toMatchObject({ mode: 'idle', x: 100 });
	});

	it('walks faster than when wandering, with the steps sped up to match', () => {
		const walking = makeState({ mode: 'walk', facing: 'left', elapsed: 0 });

		const next = control(walking, { ...none, left: true }, 1, 500);

		expect(CONTROLLED_WALK_SPEED).toBeGreaterThan(WALK_SPEED);
		expect(next.elapsed).toBeCloseTo(CONTROLLED_WALK_SPEED / WALK_SPEED);
	});

	it('stops at the edge of the strip, facing it', () => {
		const next = control(makeState({ x: 495, facing: 'left' }), { ...none, right: true }, 1, 500);
		expect(next.x).toBe(500);

		const pushing = control(next, { ...none, right: true }, 1, 500);
		expect(pushing).toMatchObject({ mode: 'idle', facing: 'right', x: 500 });
	});

	it('idles for as long as no keys are held', () => {
		const next = control(makeState({ mode: 'walk' }), none, 100, 500);

		expect(next.mode).toBe('idle');
		expect(control(next, none, 100, 500).mode).toBe('idle');
	});

	it('falls asleep and stays asleep while sleep is held', () => {
		const sleep = { ...none, sleep: true };
		let state = control(makeState(), sleep, 0, 500);
		expect(state.mode).toBe('fallAsleep');

		state = control(state, sleep, 10, 500);
		expect(state.mode).toBe('asleep');

		state = control(state, sleep, 1000, 500);
		expect(state.mode).toBe('asleep');
	});

	it('sleep wins over walking', () => {
		expect(control(makeState(), { ...none, left: true, sleep: true }, 1, 500).mode).toBe(
			'fallAsleep'
		);
	});

	it('wakes up when sleep is let go, then can walk', () => {
		let state = control(makeState({ mode: 'asleep' }), none, 0, 500);
		expect(state.mode).toBe('wakeUp');

		state = control(state, { ...none, right: true }, 0.1, 500);
		expect(state.mode).toBe('wakeUp');

		state = control(state, { ...none, right: true }, 10, 500);
		expect(state.mode).toBe('walk');
	});
});

describe('releaseControl', () => {
	it('stops a controlled walk and soon wanders again', () => {
		const next = releaseControl(makeState({ mode: 'walk' }), () => 0);

		expect(next).toMatchObject({ mode: 'idle', duration: 1 });
	});

	it('gives an endless idle or sleep an end', () => {
		expect(releaseControl(makeState({ duration: Infinity }), () => 0).duration).toBe(1);
		expect(
			releaseControl(makeState({ mode: 'asleep', duration: Infinity }), () => 0).duration
		).toBe(2);
	});
});

describe('jumping', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const jump = { ...none, jump: true };

	it('jumps from the grass, reaches the jump height, and lands', () => {
		let state = control(makeState(), jump, 0, 500);
		expect(isAirborne(state)).toBe(true);

		state = run(state, JUMP_TIME / 2, (s, dt) => control(s, none, dt, 500));
		expect(state.y).toBeCloseTo(JUMP_HEIGHT, 0);

		state = run(state, JUMP_TIME / 2 + 0.05, (s, dt) => control(s, none, dt, 500));
		expect(state).toMatchObject({ y: 0, vy: 0 });
	});

	it('cannot jump again while in the air', () => {
		const midAir = makeState({ y: 10, vy: -50 });

		expect(control(midAir, jump, 0, 500).vy).toBe(-50);
	});

	it('cannot jump while asleep', () => {
		expect(isAirborne(control(makeState({ mode: 'asleep' }), jump, 0, 500))).toBe(false);
	});

	it('can steer while in the air', () => {
		const next = control(makeState({ x: 100, y: 10, vy: 50 }), { ...none, right: true }, 0.1, 500);

		expect(next.x).toBeGreaterThan(100);
		expect(isAirborne(next)).toBe(true);
	});

	it('waits until landing to fall asleep', () => {
		const sleep = { ...none, sleep: true };
		let state = control(makeState(), jump, 0, 500);

		state = control(state, sleep, 0.1, 500);
		expect(state.mode).toBe('idle');

		state = run(state, JUMP_TIME, (s, dt) => control(s, sleep, dt, 500));
		expect(state.mode).not.toBe('idle');
		expect(isAirborne(state)).toBe(false);
	});

	it('squashes briefly on landing', () => {
		const falling = makeState({ y: 1, vy: -100 });

		const landed = control(falling, none, 0.05, 500);
		expect(landed.squash).toBe(LANDING_SQUASH_TIME);

		const recovered = control(landed, none, LANDING_SQUASH_TIME, 500);
		expect(recovered.squash).toBe(0);
	});

	it('keeps the landing squash while a movement key is held', () => {
		const falling = makeState({ y: 1, vy: -100 });
		const right = { ...none, right: true };

		const landed = control(falling, right, 0.05, 500);
		const walking = control(landed, right, 0.05, 500);

		expect(walking.mode).toBe('walk');
		expect(shapeFor(walking)).toBe('squash');
	});

	it('stretches briefly when taking off', () => {
		const launched = control(makeState(), jump, 0, 500);
		expect(shapeFor(launched)).toBe('stretch');

		const rising = control(launched, none, JUMP_STRETCH_TIME, 500);
		expect(shapeFor(rising)).toBe('normal');
		expect(isAirborne(rising)).toBe(true);
	});

	it('jumping out of a squash stretches instead', () => {
		const squashed = makeState({ squash: 0.1 });

		expect(shapeFor(control(squashed, jump, 0, 500))).toBe('stretch');
	});

	it('finishes a jump after the player lets go', () => {
		const midAir = releaseControl(makeState({ y: 10, vy: 50 }), () => 0.9);

		const landed = run(midAir, JUMP_TIME, (s, dt) => step(s, dt, 500, () => 0.9));

		expect(landed.y).toBe(0);
	});
});
