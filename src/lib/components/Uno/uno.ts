// Movement and animation logic for Uno, who wanders the grass strip.
// Kept free of the DOM so it can be tested by stepping time forward by hand.

export type Facing = 'left' | 'right';
export type Mode = 'idle' | 'walk' | 'fallAsleep' | 'asleep' | 'wakeUp';

export type UnoState = {
	mode: Mode;
	facing: Facing;
	/** Left edge of the sprite, in displayed pixels from the left of the strip */
	x: number;
	/** Where a walk is heading */
	targetX: number;
	/** Seconds spent in the current mode */
	elapsed: number;
	/** How long the current mode lasts (unused while walking) */
	duration: number;
	/** Height above the grass while jumping, in displayed pixels */
	y: number;
	/** Upward speed while jumping, in displayed pixels per second */
	vy: number;
	/** Seconds left of the little squash after landing */
	squash: number;
	/** Seconds left of the little stretch after taking off */
	stretch: number;
};

/** Each frame is 16×16 in the sprite sheet */
export const FRAME_SIZE = 16;

/** Sprite sheet rows, top to bottom */
export const ROWS = {
	idleLeft: 0,
	idleRight: 1,
	walkLeft: 2,
	walkRight: 3,
	sleep: 4
} as const;

export const FRAME_COUNTS = { idle: 3, walk: 9, sleep: 6 } as const;

/** The sleep row's first frames settle down into sleep; the last two loop while asleep */
export const SLEEP_LOOP_FRAMES = 2;
const SLEEP_TRANSITION_FRAMES = FRAME_COUNTS.sleep - SLEEP_LOOP_FRAMES;

const IDLE_FPS = 4;
// Slowed along with WALK_SPEED so the steps match the distance covered
export const WALK_FPS = 7;
const SLEEP_FPS = 6;
/** Slow, like breathing */
export const SLEEP_LOOP_FPS = 1.25;
/** Displayed pixels per second */
export const WALK_SPEED = 32;
/** A bit quicker when the player is steering, in displayed pixels per second */
export const CONTROLLED_WALK_SPEED = 48;
/** Shortest walk worth taking, in displayed pixels */
const MIN_WALK_DISTANCE = 48;
/** Chance of falling asleep each time a walk ends */
const SLEEP_CHANCE = 0.35;

const SLEEP_TRANSITION = SLEEP_TRANSITION_FRAMES / SLEEP_FPS;

/** How high a jump goes, in displayed pixels */
export const JUMP_HEIGHT = 20;
/** Seconds from leaving the grass to landing again */
export const JUMP_TIME = 0.3;
// The launch speed and gravity that give that height and airtime
const GRAVITY = (8 * JUMP_HEIGHT) / JUMP_TIME ** 2;
const JUMP_VELOCITY = (4 * JUMP_HEIGHT) / JUMP_TIME;

export function isAirborne(state: UnoState) {
	return state.y > 0 || state.vy > 0;
}

/** How long Uno stays squashed after landing, in seconds */
export const LANDING_SQUASH_TIME = 0.18;
/** How long Uno stays stretched after taking off, in seconds */
export const JUMP_STRETCH_TIME = 0.12;

export type Shape = 'normal' | 'stretch' | 'squash';

/** Whether Uno is stretched from a jump or squashed from a landing */
export function shapeFor(state: UnoState): Shape {
	if (state.squash > 0) {
		return 'squash';
	}
	if (state.stretch > 0) {
		return 'stretch';
	}
	return 'normal';
}

/** Rise and fall under gravity, squashing a little on landing */
function applyGravity(state: UnoState, dt: number): UnoState {
	const squash = Math.max(0, state.squash - dt);
	const stretch = Math.max(0, state.stretch - dt);
	if (!isAirborne(state)) {
		return { ...state, squash, stretch };
	}
	const vy = state.vy - GRAVITY * dt;
	const y = state.y + ((state.vy + vy) / 2) * dt;
	return y <= 0
		? { ...state, y: 0, vy: 0, squash: LANDING_SQUASH_TIME, stretch: 0 }
		: { ...state, y, vy, squash, stretch };
}

type Random = () => number;

function between(random: Random, min: number, max: number) {
	return min + random() * (max - min);
}

function idleFor(state: UnoState, duration: number): UnoState {
	return { ...state, mode: 'idle', elapsed: 0, duration };
}

function startWalk(state: UnoState, maxX: number, random: Random): UnoState {
	let targetX = between(random, 0, maxX);
	// Walking a few pixels looks like a twitch, so head further when there's room
	if (Math.abs(targetX - state.x) < MIN_WALK_DISTANCE && maxX > MIN_WALK_DISTANCE * 2) {
		targetX = state.x < maxX / 2 ? state.x + MIN_WALK_DISTANCE : state.x - MIN_WALK_DISTANCE;
	}
	const facing = targetX < state.x ? 'left' : 'right';
	return { ...state, mode: 'walk', facing, targetX, elapsed: 0, duration: 0 };
}

export function createUno(maxX: number, random: Random = Math.random): UnoState {
	const x = between(random, 0, maxX);
	return {
		mode: 'idle',
		facing: random() < 0.5 ? 'left' : 'right',
		x,
		targetX: x,
		elapsed: 0,
		duration: between(random, 1, 2.5),
		y: 0,
		vy: 0,
		squash: 0,
		stretch: 0
	};
}

/**
 * Advance Uno by `dt` seconds. `maxX` is the furthest right the
 * sprite's left edge may go (strip width minus sprite width).
 */
export function step(
	state: UnoState,
	dt: number,
	maxX: number,
	random: Random = Math.random
): UnoState {
	const limit = Math.max(0, maxX);
	// Keep Uno on screen if the window got narrower, and land any jump
	// that was still going when the player let go
	let next: UnoState = applyGravity(
		{
			...state,
			x: Math.min(state.x, limit),
			targetX: Math.min(state.targetX, limit),
			elapsed: state.elapsed + dt
		},
		dt
	);

	switch (next.mode) {
		case 'walk': {
			const distance = next.targetX - next.x;
			const travel = WALK_SPEED * dt;
			if (Math.abs(distance) > travel) {
				return { ...next, x: next.x + Math.sign(distance) * travel };
			}
			next = { ...next, x: next.targetX };
			if (random() < SLEEP_CHANCE) {
				return { ...next, mode: 'fallAsleep', elapsed: 0, duration: SLEEP_TRANSITION };
			}
			return idleFor(next, between(random, 1.5, 4));
		}
		case 'idle':
			return next.elapsed >= next.duration ? startWalk(next, limit, random) : next;
		case 'fallAsleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'asleep', elapsed: 0, duration: between(random, 5, 10) }
				: next;
		case 'asleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'wakeUp', elapsed: 0, duration: SLEEP_TRANSITION }
				: next;
		case 'wakeUp':
			return next.elapsed >= next.duration ? idleFor(next, between(random, 1, 2)) : next;
	}
}

// Player control. While controlled, Uno only does what the keys say: he
// idles and sleeps for as long as the player likes, so durations are Infinity.

export type HeldKeys = {
	left: boolean;
	right: boolean;
	sleep: boolean;
	/** True for one step after the jump key is pressed, not while it's held */
	jump: boolean;
};

const CONTROL_KEYS: Record<string, keyof HeldKeys> = {
	ArrowLeft: 'left',
	a: 'left',
	A: 'left',
	ArrowRight: 'right',
	d: 'right',
	D: 'right',
	ArrowUp: 'jump',
	w: 'jump',
	W: 'jump',
	ArrowDown: 'sleep',
	s: 'sleep',
	S: 'sleep'
};

/** Which held key a keyboard `event.key` controls, if any */
export function controlKeyFor(key: string): keyof HeldKeys | undefined {
	return Object.hasOwn(CONTROL_KEYS, key) ? CONTROL_KEYS[key] : undefined;
}

/**
 * Advance a controlled Uno by `dt` seconds. Holding sleep wins over moving;
 * holding both directions cancels out. He can steer in the air, but can only
 * jump from the grass and only fall asleep once he's landed.
 */
export function control(state: UnoState, keys: HeldKeys, dt: number, maxX: number): UnoState {
	const limit = Math.max(0, maxX);
	let next: UnoState = applyGravity(
		{
			...state,
			x: Math.min(state.x, limit),
			targetX: Math.min(state.targetX, limit),
			elapsed: state.elapsed + dt
		},
		dt
	);

	const awake = next.mode === 'idle' || next.mode === 'walk';
	if (keys.jump && awake && !isAirborne(next)) {
		next = { ...next, vy: JUMP_VELOCITY, squash: 0, stretch: JUMP_STRETCH_TIME };
	}

	if (keys.sleep && !isAirborne(next)) {
		switch (next.mode) {
			case 'asleep':
				return next;
			case 'fallAsleep':
				return next.elapsed >= next.duration
					? { ...next, mode: 'asleep', elapsed: 0, duration: Infinity }
					: next;
			default:
				return { ...next, mode: 'fallAsleep', elapsed: 0, duration: SLEEP_TRANSITION };
		}
	}

	if (next.mode === 'asleep' || next.mode === 'fallAsleep') {
		return { ...next, mode: 'wakeUp', elapsed: 0, duration: SLEEP_TRANSITION };
	}
	// Let him finish waking up before he goes anywhere
	if (next.mode === 'wakeUp' && next.elapsed < next.duration) {
		return next;
	}

	const direction = Number(keys.right) - Number(keys.left);
	if (direction !== 0) {
		const facing = direction < 0 ? 'left' : 'right';
		const x = Math.min(Math.max(next.x + direction * CONTROLLED_WALK_SPEED * dt, 0), limit);
		// Pushing against the edge: face that way but stand still
		if (x === next.x) {
			return next.mode === 'idle' && next.facing === facing
				? next
				: { ...idleFor(next, Infinity), facing };
		}
		// Play the walk frames faster to match the faster pace
		const elapsed =
			next.mode === 'walk' && next.facing === facing
				? state.elapsed + dt * (CONTROLLED_WALK_SPEED / WALK_SPEED)
				: 0;
		return { ...next, mode: 'walk', facing, x, targetX: x, elapsed, duration: 0 };
	}

	return next.mode === 'idle' ? { ...next, duration: Infinity } : idleFor(next, Infinity);
}

/** Hand Uno back to wandering on his own after the player lets go */
export function releaseControl(state: UnoState, random: Random = Math.random): UnoState {
	switch (state.mode) {
		case 'walk':
			return idleFor(state, between(random, 1, 2.5));
		case 'idle':
			return { ...state, duration: Math.min(state.duration, between(random, 1, 2.5)) };
		case 'asleep':
			return { ...state, duration: Math.min(state.duration, between(random, 2, 5)) };
		default:
			return state;
	}
}

export type Frame = {
	row: number;
	column: number;
	/** The sleep frames face left; mirror them when facing right */
	mirror: boolean;
};

export function frameFor(state: UnoState): Frame {
	const facingLeft = state.facing === 'left';
	const lastTransitionFrame = SLEEP_TRANSITION_FRAMES - 1;
	const sleepProgress = Math.min(Math.floor(state.elapsed * SLEEP_FPS), lastTransitionFrame);
	const sleepLoopFrame =
		SLEEP_TRANSITION_FRAMES + (Math.floor(state.elapsed * SLEEP_LOOP_FPS) % SLEEP_LOOP_FRAMES);

	switch (state.mode) {
		case 'idle':
			return {
				row: facingLeft ? ROWS.idleLeft : ROWS.idleRight,
				column: Math.floor(state.elapsed * IDLE_FPS) % FRAME_COUNTS.idle,
				mirror: false
			};
		case 'walk':
			return {
				row: facingLeft ? ROWS.walkLeft : ROWS.walkRight,
				column: Math.floor(state.elapsed * WALK_FPS) % FRAME_COUNTS.walk,
				mirror: false
			};
		case 'fallAsleep':
			return { row: ROWS.sleep, column: sleepProgress, mirror: !facingLeft };
		case 'asleep':
			return { row: ROWS.sleep, column: sleepLoopFrame, mirror: !facingLeft };
		case 'wakeUp':
			return { row: ROWS.sleep, column: lastTransitionFrame - sleepProgress, mirror: !facingLeft };
	}
}
