import {
	FRAME_COUNTS,
	ROWS,
	SLEEP_LOOP_FPS,
	WALK_FPS,
	WALK_SPEED,
	createUno,
	frameFor,
	step,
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
