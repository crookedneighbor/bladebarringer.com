import {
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
	releaseControl,
	step,
	type HeldKeys,
	type UnoState
} from './uno';

function makeState(overrides: Partial<UnoState> = {}): UnoState {
	return {
		mode: 'idle',
		facing: 'right',
		x: 100,
		targetX: 100,
		elapsed: 0,
		duration: 1,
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
	});

	it('ignores other keys', () => {
		expect(controlKeyFor('w')).toBeUndefined();
		expect(controlKeyFor('toString')).toBeUndefined();
	});
});

describe('control', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false };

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
		expect(control(makeState(), { left: true, right: false, sleep: true }, 1, 500).mode).toBe(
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
