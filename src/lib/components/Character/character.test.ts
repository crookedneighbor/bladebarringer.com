import {
	ACCELERATION_TIME,
	COYOTE_TIME,
	CONTROLLED_WALK_SPEED,
	DECELERATION_TIME,
	JUMP_BUFFER,
	JUMP_STRETCH_TIME,
	LANDING_SQUASH_TIME,
	WALK_SPEED,
	bonk,
	control,
	controlKeyFor,
	DOZE_RATE,
	createCharacter,
	doze,
	napLength,
	frameFor,
	HOP_HEIGHT,
	isAirborne,
	isRising,
	perkUp,
	releaseControl,
	shapeFor,
	type Ledge,
	step,
	type CharacterState,
	type HeldKeys
} from './character';
import { pikuniku, uno } from './characters';
import { ledgeFor } from './ledges';

// Run many small steps, the way the animation loop does
function run(
	state: CharacterState,
	seconds: number,
	advance: (state: CharacterState, dt: number) => CharacterState
): CharacterState {
	const dt = 1 / 120;
	for (let t = 0; t < seconds; t += dt) {
		state = advance(state, dt);
	}
	return state;
}

function makeState(overrides: Partial<CharacterState> = {}): CharacterState {
	const y = overrides.y ?? 0;
	const vy = overrides.vy ?? 0;
	return {
		mode: 'idle',
		facing: 'right',
		x: 100,
		targetX: 100,
		elapsed: 0,
		duration: 1,
		squash: 0,
		stretch: 0,
		// Standing on the grass unless it's given a height or speed
		grounded: y === 0 && vy === 0,
		...overrides,
		y,
		vy
	};
}

// Returns each value in turn, repeating the last one
function sequence(...values: number[]) {
	let i = 0;
	return () => values[Math.min(i++, values.length - 1)];
}

describe('createCharacter', () => {
	it('starts idle somewhere on the strip', () => {
		const uno = createCharacter(500, () => 0.5);

		expect(uno.mode).toBe('idle');
		expect(uno.x).toBe(250);
	});
});

describe('step', () => {
	it('walks toward the target at walking speed', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 300 });

		const next = step(state, uno, 1, 500);

		expect(next.x).toBe(100 + WALK_SPEED);
		expect(next.mode).toBe('walk');
	});

	it('walks left when the target is to the left', () => {
		const state = makeState({ mode: 'walk', facing: 'left', x: 300, targetX: 100 });

		expect(step(state, uno, 1, 500).x).toBe(300 - WALK_SPEED);
	});

	it('stops and idles at the target when it does not fall asleep', () => {
		const state = makeState({ mode: 'walk', x: 290, targetX: 300 });

		const next = step(state, uno, 1, 500, () => 0.9);

		expect(next.x).toBe(300);
		expect(next.mode).toBe('idle');
	});

	it('sometimes falls asleep at the end of a walk', () => {
		const state = makeState({ mode: 'walk', x: 290, targetX: 300 });

		expect(step(state, uno, 1, 500, () => 0).mode).toBe('fallAsleep');
	});

	it('goes from falling asleep, to asleep, to waking up, to idle', () => {
		let state = makeState({ mode: 'fallAsleep', duration: 1 });

		state = step(state, uno, 1, 500, () => 0);
		expect(state.mode).toBe('asleep');

		state = step(state, uno, state.duration, 500, () => 0);
		expect(state.mode).toBe('wakeUp');

		state = step(state, uno, state.duration, 500, () => 0);
		expect(state.mode).toBe('idle');
	});

	it('starts a walk after idling, facing the way it is going', () => {
		const state = makeState({ x: 400, duration: 1 });

		const next = step(state, uno, 1, 500, () => 0.1);

		expect(next.mode).toBe('walk');
		expect(next.targetX).toBe(50);
		expect(next.facing).toBe('left');
	});

	it('takes a longer walk instead of a tiny one', () => {
		const state = makeState({ x: 100, duration: 1 });

		// 0.21 * 500 = 105, only 5px away
		const next = step(state, uno, 1, 500, sequence(0.21));

		expect(Math.abs(next.targetX - next.x)).toBeGreaterThanOrEqual(48);
	});

	it('stays on screen when the strip gets narrower', () => {
		const state = makeState({ mode: 'walk', x: 800, targetX: 900 });

		const next = step(state, uno, 0, 300);

		expect(next.x).toBeLessThanOrEqual(300);
		expect(next.targetX).toBeLessThanOrEqual(300);
	});
});

describe('napLength', () => {
	it('is usually a few seconds', () => {
		const nap = napLength(sequence(0.5, 0.5));
		expect(nap).toBeGreaterThanOrEqual(5);
		expect(nap).toBeLessThanOrEqual(10);
	});

	it('is now and then a minute or more', () => {
		const nap = napLength(sequence(0.01, 0.5));
		expect(nap).toBeGreaterThanOrEqual(60);
		expect(nap).toBeLessThanOrEqual(90);
	});
});

describe('doze', () => {
	it('leaves someone awake as they were, most of the time', () => {
		const state = makeState({ y: 40, grounded: false });
		expect(doze(state, uno, 1 / 60, () => 0.99)).toBe(state);
	});

	it('nods off now and then, without moving', () => {
		const state = makeState({ x: 120, y: 40, grounded: false });
		const next = doze(state, uno, 1, () => DOZE_RATE / 2);
		expect(next).toMatchObject({ mode: 'fallAsleep', x: 120, y: 40, elapsed: 0 });
	});

	it('sleeps a while, then wakes up', () => {
		const state = doze(makeState(), uno, 1, () => 0);
		const modes = new Set<string>();
		run(state, 200, (current, dt) => {
			const next = doze(current, uno, dt, sequence(0.5));
			modes.add(next.mode);
			return next;
		});
		expect([...modes]).toEqual(['fallAsleep', 'asleep', 'wakeUp', 'idle']);
	});

	it("doesn't for someone who doesn't sleep", () => {
		const state = makeState();
		expect(doze(state, pikuniku, 1, () => 0)).toBe(state);
	});
});

describe('frameFor', () => {
	it("shows the startled frame while someone's carrying them, whichever way they face", () => {
		for (const facing of ['left', 'right'] as const) {
			const frame = frameFor(makeState({ facing, mode: 'walk' }), uno, true);
			expect(frame).toEqual({ row: 5, column: 0, mirror: false });
		}
		// Pikuniku holds his jumping frame
		expect(frameFor(makeState({ facing: 'right' }), pikuniku, true)).toEqual({
			row: 0,
			column: 10,
			mirror: false
		});
	});

	it('shows the sleep frames while carried and asleep', () => {
		expect(frameFor(makeState({ mode: 'asleep' }), uno, true).row).toBe(4);
		expect(frameFor(makeState({ mode: 'fallAsleep', elapsed: 10 }), uno, true)).toEqual(
			frameFor(makeState({ mode: 'fallAsleep', elapsed: 10 }), uno)
		);
		expect(frameFor(makeState({ mode: 'wakeUp' }), uno, true).row).toBe(4);
	});

	it('uses the idle row for the way it faces', () => {
		expect(frameFor(makeState({ facing: 'left' }), uno).row).toBe(0);
		expect(frameFor(makeState({ facing: 'right' }), uno).row).toBe(1);
	});

	it('cycles through the walk frames', () => {
		const frame = frameFor(makeState({ mode: 'walk', facing: 'left', elapsed: 3 / 7 }), uno);

		expect(frame).toEqual({ row: 2, column: 3, mirror: false });
	});

	it('loops walk frames back to the start', () => {
		const frame = frameFor(makeState({ mode: 'walk', elapsed: 9 / 7 }), uno);

		expect(frame.column).toBe(0);
	});

	it('falls asleep through the first sleep frames, stopping before the last two', () => {
		expect(frameFor(makeState({ mode: 'fallAsleep', elapsed: 0 }), uno).column).toBe(0);
		expect(frameFor(makeState({ mode: 'fallAsleep', elapsed: 10 }), uno).column).toBe(3);
	});

	it('alternates the last two sleep frames while asleep', () => {
		const asleepAt = (elapsed: number) =>
			frameFor(makeState({ mode: 'asleep', elapsed }), uno).column;

		expect(asleepAt(0)).toBe(4);
		expect(asleepAt(0.8)).toBe(5);
		expect(asleepAt(1.6)).toBe(4);
	});

	it('mirrors the sleep frames when facing right', () => {
		expect(frameFor(makeState({ mode: 'asleep', facing: 'right' }), uno)).toEqual({
			row: 4,
			column: 4,
			mirror: true
		});
	});

	it('plays the falling asleep frames in reverse when waking up', () => {
		expect(frameFor(makeState({ mode: 'wakeUp', elapsed: 0 }), uno).column).toBe(3);
		expect(frameFor(makeState({ mode: 'wakeUp', elapsed: 10 }), uno).column).toBe(0);
	});
});

describe('frameFor with Pikuniku', () => {
	it('idles facing the viewer, never mirrored', () => {
		expect(frameFor(makeState({ facing: 'left' }), pikuniku)).toEqual({
			row: 0,
			column: 0,
			mirror: false
		});
		expect(frameFor(makeState({ facing: 'right', elapsed: 0.4 }), pikuniku).column).toBe(1);
	});

	it('walks with the frames after the idle ones, mirrored to walk left', () => {
		expect(frameFor(makeState({ mode: 'walk', facing: 'right' }), pikuniku)).toEqual({
			row: 0,
			column: 2,
			mirror: false
		});
		expect(frameFor(makeState({ mode: 'walk', facing: 'left' }), pikuniku).mirror).toBe(true);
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
		expect(controlKeyFor(' ')).toBe('jump');
	});

	it('ignores other keys', () => {
		expect(controlKeyFor('q')).toBeUndefined();
		expect(controlKeyFor('toString')).toBeUndefined();
	});
});

describe('control', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };

	it('walks in the held direction', () => {
		const next = control(makeState({ x: 100 }), uno, { ...none, left: true }, 1, 500);

		expect(next).toMatchObject({ mode: 'walk', facing: 'left', x: 100 - CONTROLLED_WALK_SPEED });
	});

	it('stands still when both directions are held', () => {
		const next = control(makeState({ x: 100 }), uno, { ...none, left: true, right: true }, 1, 500);

		expect(next).toMatchObject({ mode: 'idle', x: 100 });
	});

	it('walks faster than when wandering, with the steps sped up to match', () => {
		const walking = makeState({ mode: 'walk', facing: 'left', elapsed: 0 });

		const next = control(walking, uno, { ...none, left: true }, 1, 500);

		expect(CONTROLLED_WALK_SPEED).toBeGreaterThan(WALK_SPEED);
		expect(next.elapsed).toBeCloseTo(CONTROLLED_WALK_SPEED / WALK_SPEED);
	});

	it('stops at the edge of the strip, facing it', () => {
		const next = control(
			makeState({ x: 495, facing: 'left' }),
			uno,
			{ ...none, right: true },
			1,
			500
		);
		expect(next.x).toBe(500);

		const pushing = control(next, uno, { ...none, right: true }, 1, 500);
		expect(pushing).toMatchObject({ mode: 'idle', facing: 'right', x: 500 });
	});

	it('idles for as long as no keys are held', () => {
		const next = control(makeState({ mode: 'walk' }), uno, none, 100, 500);

		expect(next.mode).toBe('idle');
		expect(control(next, uno, none, 100, 500).mode).toBe('idle');
	});

	it('falls asleep and stays asleep while sleep is held', () => {
		const sleep = { ...none, sleep: true };
		let state = control(makeState(), uno, sleep, 0, 500);
		expect(state.mode).toBe('fallAsleep');

		state = control(state, uno, sleep, 10, 500);
		expect(state.mode).toBe('asleep');

		state = control(state, uno, sleep, 1000, 500);
		expect(state.mode).toBe('asleep');
	});

	it('sleep wins over walking', () => {
		expect(control(makeState(), uno, { ...none, left: true, sleep: true }, 1, 500).mode).toBe(
			'fallAsleep'
		);
	});

	it('wakes up when sleep is let go, then can walk', () => {
		let state = control(makeState({ mode: 'asleep' }), uno, none, 0, 500);
		expect(state.mode).toBe('wakeUp');

		state = control(state, uno, { ...none, right: true }, 0.1, 500);
		expect(state.mode).toBe('wakeUp');

		state = control(state, uno, { ...none, right: true }, 10, 500);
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
		let state = control(makeState(), uno, jump, 0, 500);
		expect(isAirborne(state)).toBe(true);

		state = run(state, uno.jump.time / 2, (s, dt) => control(s, uno, none, dt, 500));
		expect(state.y).toBeCloseTo(uno.jump.height, 0);

		state = run(state, uno.jump.time / 2 + 0.05, (s, dt) => control(s, uno, none, dt, 500));
		expect(state).toMatchObject({ y: 0, vy: 0 });
	});

	it('pulls himself up onto a ledge just above the top of his jump', () => {
		const letter: Ledge = { left: 90, right: 110, height: uno.jump.height + 8 };
		let state = control(makeState({ x: 100 }), uno, jump, 0, 500);
		state = run(state, uno.jump.time, (s, dt) => control(s, uno, none, dt, 500, [letter]));
		expect(state).toMatchObject({ y: letter.height, grounded: true });
	});

	it("can't pull himself up onto one further out of reach", () => {
		const letter: Ledge = { left: 90, right: 110, height: uno.jump.height + 20 };
		let state = control(makeState({ x: 100 }), uno, jump, 0, 500);
		state = run(state, uno.jump.time, (s, dt) => control(s, uno, none, dt, 500, [letter]));
		expect(state.y).toBe(0);
	});

	it('cannot jump again while in the air', () => {
		const midAir = makeState({ y: 10, vy: -50 });

		expect(control(midAir, uno, jump, 0, 500).vy).toBe(-50);
	});

	it('cannot jump while asleep', () => {
		expect(isAirborne(control(makeState({ mode: 'asleep' }), uno, jump, 0, 500))).toBe(false);
	});

	it('can steer while in the air', () => {
		const next = control(
			makeState({ x: 100, y: 10, vy: 50 }),
			uno,
			{ ...none, right: true },
			0.1,
			500
		);

		expect(next.x).toBeGreaterThan(100);
		expect(isAirborne(next)).toBe(true);
	});

	it('waits until landing to fall asleep', () => {
		const sleep = { ...none, sleep: true };
		let state = control(makeState(), uno, jump, 0, 500);

		state = control(state, uno, sleep, 0.1, 500);
		expect(state.mode).toBe('idle');

		state = run(state, uno.jump.time, (s, dt) => control(s, uno, sleep, dt, 500));
		expect(state.mode).not.toBe('idle');
		expect(isAirborne(state)).toBe(false);
	});

	it('squashes briefly on landing', () => {
		const falling = makeState({ y: 1, vy: -100 });

		const landed = control(falling, uno, none, 0.05, 500);
		expect(landed.squash).toBe(LANDING_SQUASH_TIME);

		const recovered = control(landed, uno, none, LANDING_SQUASH_TIME, 500);
		expect(recovered.squash).toBe(0);
	});

	it('keeps the landing squash while a movement key is held', () => {
		const falling = makeState({ y: 1, vy: -100 });
		const right = { ...none, right: true };

		const landed = control(falling, uno, right, 0.05, 500);
		const walking = control(landed, uno, right, 0.05, 500);

		expect(walking.mode).toBe('walk');
		expect(shapeFor(walking)).toBe('squash');
	});

	it('stretches briefly when taking off', () => {
		const launched = control(makeState(), uno, jump, 0, 500);
		expect(shapeFor(launched)).toBe('stretch');

		const rising = control(launched, uno, none, JUMP_STRETCH_TIME, 500);
		expect(shapeFor(rising)).toBe('normal');
		expect(isAirborne(rising)).toBe(true);
	});

	it('jumping out of a squash stretches instead', () => {
		const squashed = makeState({ squash: 0.1 });

		expect(shapeFor(control(squashed, uno, jump, 0, 500))).toBe('stretch');
	});

	it('finishes a jump after the player lets go', () => {
		const midAir = releaseControl(makeState({ y: 10, vy: 50 }), () => 0.9);

		const landed = run(midAir, uno.jump.time, (s, dt) => step(s, uno, dt, 500, () => 0.9));

		expect(landed.y).toBe(0);
	});
});

describe('Pikuniku', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const neverHop = () => 0.99;

	it('never falls asleep at the end of a walk', () => {
		const state = makeState({ mode: 'walk', x: 99, targetX: 100 });

		expect(step(state, pikuniku, 1, 500, () => 0.01).mode).toBe('idle');
	});

	it('does not fall asleep when down is held', () => {
		const next = control(makeState(), pikuniku, { ...none, sleep: true }, 1, 500);

		expect(next.mode).toBe('idle');
	});

	it('runs faster than Uno, wandering and when steered', () => {
		const walking = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const right = { ...none, right: true };

		expect(step(walking, pikuniku, 1, 500, () => 0.99).x).toBeGreaterThan(
			step(walking, uno, 1, 500, () => 0.99).x
		);
		expect(control(walking, pikuniku, right, 1, 500).x).toBeGreaterThan(
			control(walking, uno, right, 1, 500).x
		);
	});

	it('hops on his own now and then while under an underline he can reach', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const above: Ledge = { left: 50, right: 150, height: 60 };

		expect(isAirborne(step(state, pikuniku, 0.1, 500, () => 0, [above]))).toBe(true);
		expect(isAirborne(step(state, pikuniku, 0.1, 500, neverHop, [above]))).toBe(false);
	});

	it('does not hop when there is no underline above him', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const elsewhere: Ledge = { left: 300, right: 400, height: 60 };

		expect(isAirborne(step(state, pikuniku, 0.1, 500, () => 0))).toBe(false);
		expect(isAirborne(step(state, pikuniku, 0.1, 500, () => 0, [elsewhere]))).toBe(false);
	});

	it('does not hop at an underline too high to reach', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const tooHigh: Ledge = { left: 50, right: 150, height: pikuniku.jump.height + 10 };

		expect(isAirborne(step(state, pikuniku, 0.1, 500, () => 0, [tooHigh]))).toBe(false);
	});

	it('does not hop at the underline he is standing on', () => {
		const standing = makeState({ mode: 'walk', x: 100, targetX: 400, y: 60, grounded: true });
		const under: Ledge = { left: 50, right: 150, height: 60 };

		expect(isAirborne(step(standing, pikuniku, 0.1, 500, () => 0, [under]))).toBe(false);
	});

	it('keeps walking through a hop', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const above: Ledge = { left: 50, right: 150, height: 60 };

		const next = step(state, pikuniku, 0.1, 500, () => 0, [above]);

		expect(next).toMatchObject({ mode: 'walk' });
		expect(isAirborne(next)).toBe(true);
		expect(next.x).toBeGreaterThan(100);
	});

	it('shows his jump frame while rising', () => {
		const launched = control(makeState(), pikuniku, { ...none, jump: true }, 0, 500);
		const rising = control(launched, pikuniku, none, 0.05, 500);

		expect(frameFor(rising, pikuniku)).toEqual({ row: 0, column: 10, mirror: false });
	});

	it('plays his fall frames after the top of the jump, holding the last', () => {
		const launched = control(makeState(), pikuniku, { ...none, jump: true }, 0, 500);
		const top = pikuniku.jump.time / 2;
		const frameAt = (seconds: number) =>
			frameFor(
				run(launched, seconds, (s, dt) => control(s, pikuniku, none, dt, 500)),
				pikuniku
			).column;

		expect(frameAt(top + 0.05)).toBe(11);
		expect(frameAt(top + 0.17)).toBe(12);
	});

	it('mirrors his jump frames when facing left', () => {
		const midAir = makeState({ facing: 'left', y: 10, vy: 100 });

		expect(frameFor(midAir, pikuniku).mirror).toBe(true);
	});

	it('jumps much higher than Uno', () => {
		const peak = (character: typeof uno) =>
			run(
				control(makeState(), character, { ...none, jump: true }, 0, 500),
				character.jump.time / 2,
				(s, dt) => control(s, character, none, dt, 500)
			).y;

		expect(peak(pikuniku)).toBeGreaterThan(peak(uno) * 2);
	});
});

describe('Uno', () => {
	it('keeps his idle or walk frames in the air', () => {
		const midAir = makeState({ mode: 'walk', facing: 'left', y: 10, vy: 100 });

		expect(frameFor(midAir, uno).row).toBe(2);
	});

	it('hops on his own now and then, up to what he can pull himself onto', () => {
		const state = makeState({ mode: 'walk', x: 100, targetX: 400 });
		const reach = uno.jump.height + (uno.jump.mantle ?? 0);
		const within: Ledge = { left: 50, right: 150, height: reach - 2 };
		const beyond: Ledge = { left: 50, right: 150, height: reach + 2 };

		expect(isAirborne(step(state, uno, 0.1, 500, () => 0, [within]))).toBe(true);
		expect(isAirborne(step(state, uno, 0.1, 500, () => 0, [beyond]))).toBe(false);
	});

	it('mostly walks along a ledge he is up on, rather than off it', () => {
		const ledge: Ledge = { left: 80, right: 160, height: 40 };
		const resting = makeState({ x: 100, targetX: 100, y: 40, elapsed: 2, duration: 1 });

		const stays = step(resting, uno, 0, 500, () => 0.5, [ledge]);
		expect(stays.mode).toBe('walk');
		expect(stays.targetX).toBeGreaterThanOrEqual(80);
		expect(stays.targetX).toBeLessThanOrEqual(160);

		const wanders = step(resting, uno, 0, 500, sequence(0.99, 0.95, 0.95), [ledge]);
		expect(wanders.targetX).toBeGreaterThan(160);
	});
});

describe('ledges', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const ledge: Ledge = { left: 50, right: 150, height: 40 };
	const fall = (state: CharacterState, seconds: number, ledges = [ledge]) =>
		run(state, seconds, (s, dt) => control(s, pikuniku, none, dt, 500, ledges));

	it('lands on a ledge when coming down onto it', () => {
		// Long enough to land, short enough to still be squashed
		const landed = fall(makeState({ x: 100, y: 60, vy: -10 }), 0.2);

		expect(landed).toMatchObject({ y: 40, vy: 0, grounded: true });
		expect(shapeFor(landed)).toBe('squash');
	});

	it('passes up through a ledge from below, then lands on it', () => {
		const launched = control(makeState({ x: 100 }), pikuniku, { ...none, jump: true }, 0, 500, [
			ledge
		]);

		const passing = fall(launched, 0.1);
		expect(passing.y).toBeGreaterThan(40);
		expect(passing.vy).toBeGreaterThan(0);

		expect(fall(launched, 2)).toMatchObject({ y: 40, grounded: true });
	});

	it('falls past a ledge it is not over', () => {
		const landed = fall(makeState({ x: 300, y: 60, vy: -10 }), 1);

		expect(landed).toMatchObject({ y: 0, grounded: true });
	});

	it('lands on the highest ledge it falls onto', () => {
		const lower: Ledge = { left: 0, right: 200, height: 20 };

		expect(fall(makeState({ x: 100, y: 60, vy: -10 }), 1, [lower, ledge]).y).toBe(40);
	});

	it('stays on a ledge while standing on it', () => {
		const standing = makeState({ x: 100, y: 40, grounded: true });

		expect(fall(standing, 1)).toMatchObject({ y: 40, grounded: true });
	});

	it('falls after walking off the end of a ledge', () => {
		const standing = makeState({ x: 145, y: 40, grounded: true });

		const walkedOff = run(standing, 1, (s, dt) =>
			control(s, pikuniku, { ...none, right: true }, dt, 500, [ledge])
		);

		expect(walkedOff).toMatchObject({ y: 0, grounded: true });
		expect(walkedOff.x).toBeGreaterThan(150);
	});

	it('follows a ledge that moves a little, like when fonts load', () => {
		const standing = makeState({ x: 100, y: 40, grounded: true });

		expect(fall(standing, 0.1, [{ ...ledge, height: 42 }]).y).toBe(42);
	});

	it('can jump again from a ledge', () => {
		const standing = makeState({ x: 100, y: 40, grounded: true });

		const launched = control(standing, pikuniku, { ...none, jump: true }, 0, 500, [ledge]);
		const rising = fall(launched, 0.05);

		expect(rising.y).toBeGreaterThan(40);
		expect(isAirborne(rising)).toBe(true);
	});

	it('wanders off ledges too', () => {
		const standing = makeState({ mode: 'walk', x: 140, targetX: 300, y: 40, grounded: true });

		const walked = run(standing, 1, (s, dt) => step(s, uno, dt, 500, () => 0.99, [ledge]));

		expect(walked.y).toBe(0);
	});
});

describe('dropping through ledges', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const down = { ...none, sleep: true };
	const ledge: Ledge = { left: 50, right: 150, height: 40 };
	const standing = makeState({ x: 100, y: 40, grounded: true });

	it('drops Pikuniku through the ledge he is standing on', () => {
		const dropped = control(standing, pikuniku, down, 0, 500, [ledge]);
		expect(isAirborne(dropped)).toBe(true);

		const landed = run(dropped, 1, (s, dt) => control(s, pikuniku, none, dt, 500, [ledge]));
		expect(landed).toMatchObject({ y: 0, grounded: true });
	});

	it('drops through every ledge below while down is held', () => {
		const lower: Ledge = { left: 0, right: 200, height: 20 };

		const landed = run(standing, 1, (s, dt) => control(s, pikuniku, down, dt, 500, [lower, ledge]));

		expect(landed.y).toBe(0);
	});

	it('does nothing on the grass', () => {
		expect(control(makeState(), pikuniku, down, 0.1, 500)).toMatchObject({ y: 0, grounded: true });
	});

	it('makes Uno fall asleep on a ledge instead', () => {
		const next = control(standing, uno, down, 0, 500, [ledge]);

		expect(next).toMatchObject({ mode: 'fallAsleep', y: 40, grounded: true });
	});
});

describe('ledgeFor', () => {
	it('places a ledge over the underline, relative to the strip', () => {
		const underline = { left: 300, right: 500, top: 400 };
		const track = { left: 100, ground: 480 };

		expect(ledgeFor(underline, track, 32, 2)).toEqual({
			// Over the ledge whenever the sprite's middle is
			left: 300 - 100 - 16,
			right: 500 - 100 - 16,
			// Feet sink one sprite pixel into the underline, like the grass
			height: 480 - 402
		});
	});
});

describe('bonking', () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false };

	it('only counts on the way up', () => {
		expect(isRising(makeState({ y: 10, vy: 50 }))).toBe(true);
		expect(isRising(makeState({ y: 10, vy: -50 }))).toBe(false);
		expect(isRising(makeState())).toBe(false);
	});

	it('stops the climb, and they fall back down to land', () => {
		const rising = makeState({ y: 30, vy: 200 });
		const bonked = bonk(rising);

		expect(bonked.vy).toBe(0);
		const next = control(bonked, pikuniku, none, 1 / 60, 500);
		expect(next.y).toBeLessThan(30);
		expect(run(bonked, 2, (s, dt) => control(s, pikuniku, none, dt, 500))).toMatchObject({
			y: 0,
			grounded: true
		});
	});

	it('shows the falling frame straight away', () => {
		const bonked = bonk(makeState({ y: 30, vy: 200 }));
		const falling = frameFor({ ...bonked, vy: -1 }, pikuniku);

		expect(frameFor(bonked, pikuniku).column).toBe(falling.column);
	});

	it('leaves anyone not rising alone', () => {
		const falling = makeState({ y: 30, vy: -100 });

		expect(bonk(falling)).toBe(falling);
	});
});

describe("the player's controls", () => {
	const none: HeldKeys = { left: false, right: false, sleep: false, jump: false, jumpHeld: false };
	const right = { ...none, right: true };
	const player = (keys: HeldKeys) => (s: CharacterState, dt: number) =>
		control(s, uno, keys, dt, 500, [], true);

	it('speeds up to full speed rather than starting at it', () => {
		const first = control(makeState({ x: 100 }), uno, right, 1 / 60, 500, [], true);
		expect(first.vx).toBeGreaterThan(0);
		expect(first.vx).toBeLessThan(CONTROLLED_WALK_SPEED);
		expect(first.mode).toBe('walk');

		const going = run(makeState({ x: 100 }), ACCELERATION_TIME + 0.02, player(right));
		expect(going.vx).toBe(CONTROLLED_WALK_SPEED);
	});

	it('slides a little to a stop once let go', () => {
		const going = run(makeState({ x: 100 }), 0.5, player(right));
		const stopped = run(going, DECELERATION_TIME + 0.05, player(none));

		expect(stopped.x).toBeGreaterThan(going.x);
		expect(stopped.x - going.x).toBeLessThan(CONTROLLED_WALK_SPEED * DECELERATION_TIME);
		expect(stopped).toMatchObject({ mode: 'idle', vx: 0 });
	});

	it('turns around quickly, facing the new way straight away', () => {
		const going = run(makeState({ x: 100 }), 0.5, player(right));
		const turning = control(going, uno, { ...none, left: true }, 1 / 60, 500, [], true);
		expect(turning.facing).toBe('left');

		const back = run(
			turning,
			DECELERATION_TIME + ACCELERATION_TIME,
			player({ ...none, left: true })
		);
		expect(back.vx).toBe(-CONTROLLED_WALK_SPEED);
	});

	it('has less grip in the air', () => {
		const onGrass = control(makeState(), uno, right, 1 / 60, 500, [], true);
		const inAir = control(makeState({ y: 50, vy: 1 }), uno, right, 1 / 60, 500, [], true);

		expect(inAir.vx).toBeLessThan(onGrass.vx!);
	});

	it('stops dead against the edge of the strip', () => {
		const going = run(makeState({ x: 400 }), 3, player(right));
		expect(going).toMatchObject({ x: 500, vx: 0, mode: 'idle', facing: 'right' });
	});

	it('jumps to full height while the key is held, and lower for a tap', () => {
		const top = (keys: HeldKeys) => {
			let state = control(makeState(), pikuniku, { ...keys, jump: true }, 0, 500, [], true);
			let highest = 0;
			for (let t = 0; t < pikuniku.jump.time; t += 1 / 120) {
				state = control(state, pikuniku, keys, 1 / 120, 500, [], true);
				highest = Math.max(highest, state.y);
			}
			return highest;
		};
		const held = top({ ...none, jumpHeld: true });
		const tapped = top(none);

		expect(held).toBeCloseTo(pikuniku.jump.height, 0);
		expect(tapped).toBeCloseTo(pikuniku.jump.height / 3, 0);
	});

	it('jumps to full height on their own, without holding anything', () => {
		let state = control(makeState(), pikuniku, { ...none, jump: true }, 0, 500);
		state = run(state, pikuniku.jump.time / 2, (s, dt) => control(s, pikuniku, none, dt, 500));
		expect(state.y).toBeCloseTo(pikuniku.jump.height, 0);
	});

	it('can still jump just after walking off the edge of a ledge', () => {
		const ledge: Ledge = { left: 0, right: 100, height: 40 };
		const onLedge = makeState({ x: 99, y: 40, grounded: true });
		// Walk off the end
		const state = run(onLedge, 0.1, (s, dt) =>
			control(s, uno, { ...right, jumpHeld: true }, dt, 500, [ledge], true)
		);
		expect(isAirborne(state)).toBe(true);
		expect(state.vy).toBeLessThanOrEqual(0);

		const late = control(
			state,
			uno,
			{ ...none, jump: true, jumpHeld: true },
			1 / 120,
			500,
			[ledge],
			true
		);
		expect(isRising(late)).toBe(true);
	});

	it("can't once they've been falling a while", () => {
		const ledge: Ledge = { left: 0, right: 100, height: 40 };
		let state = control(
			makeState({ x: 101, y: 40, grounded: true }),
			uno,
			none,
			1 / 120,
			500,
			[ledge],
			true
		);
		state = run(state, COYOTE_TIME + 0.02, player(none));

		const tooLate = control(state, uno, { ...none, jump: true }, 1 / 120, 500, [], true);
		expect(isRising(tooLate)).toBe(false);
	});

	it('jumps on landing when jump was pressed just before', () => {
		// Coming down, a few pixels above the grass
		const falling = makeState({ y: 3, vy: -100 });
		const pressed = control(
			falling,
			uno,
			{ ...none, jump: true, jumpHeld: true },
			1 / 120,
			500,
			[],
			true
		);
		expect(isRising(pressed)).toBe(false);

		const landed = run(pressed, JUMP_BUFFER / 2, player({ ...none, jumpHeld: true }));
		expect(isRising(landed)).toBe(true);
	});

	it('forgets a jump pressed too long before landing', () => {
		const falling = makeState({ y: 40, vy: -100 });
		const pressed = control(falling, uno, { ...none, jump: true }, 1 / 120, 500, [], true);

		const landed = run(pressed, 1, player(none));
		expect(landed).toMatchObject({ grounded: true, y: 0 });
	});

	it("doesn't buffer jumps for characters moving on their own", () => {
		const falling = makeState({ y: 3, vy: -100 });
		const pressed = control(falling, uno, { ...none, jump: true }, 1 / 120, 500);

		const landed = run(pressed, JUMP_BUFFER / 2, (s, dt) => control(s, uno, none, dt, 500));
		expect(isRising(landed)).toBe(false);
	});

	it("can't jump again in the air after a jump", () => {
		let state = control(makeState(), uno, { ...none, jump: true }, 0, 500, [], true);
		state = run(state, 0.05, player({ ...none, jumpHeld: true }));
		const vy = state.vy;

		const again = control(state, uno, { ...none, jump: true, jumpHeld: true }, 0, 500, [], true);
		expect(again.vy).toBe(vy);
	});
});

describe('perking up', () => {
	const standing = (changes: Partial<CharacterState> = {}): CharacterState => ({
		...createCharacter(500, () => 0.9),
		mode: 'idle',
		duration: 5,
		...changes
	});

	it('on the grass, hops a little way up and comes back down', () => {
		let state = perkUp(standing(), uno.jump);
		expect(isAirborne(state)).toBe(true);
		let highest = 0;
		for (let time = 0; time < 1; time += 1 / 120) {
			state = step(state, uno, 1 / 120, 500, () => 0.5);
			highest = Math.max(highest, state.y);
		}
		expect(highest).toBeCloseTo(HOP_HEIGHT, 0);
		expect(isAirborne(state)).toBe(false);
		expect(state.y).toBe(0);
	});

	it('up on an underline, only squashes, without leaving it', () => {
		const state = perkUp(standing({ y: 30 }), uno.jump);
		expect(isAirborne(state)).toBe(false);
		expect(state.y).toBe(30);
		expect(shapeFor(state)).toBe('squash');
	});

	it('asleep or already in the air, takes no notice', () => {
		const asleep = standing({ mode: 'asleep' });
		expect(perkUp(asleep, uno.jump)).toBe(asleep);
		const flying = standing({ grounded: false, y: 10, vy: 50 });
		expect(perkUp(flying, uno.jump)).toBe(flying);
	});
});
