// A little cloud that drifts over the heading, blinks now and then, and
// sometimes rains on the letter beneath it. Kept free of the DOM, like the
// other characters' logic.

/** Each cloud frame is 48×40, drawn at its native size */
export const CLOUD_WIDTH = 48;
export const CLOUD_HEIGHT = 40;
export const CLOUD_FRAMES = 5;

/** The rain sheet's frames are 32×16; the rain tiles downward under the cloud */
export const RAIN_WIDTH = 32;
export const RAIN_HEIGHT = 16;
export const RAIN_FRAMES = 4;
const RAIN_FPS = 10;
/** Where the rain starts, in the cloud's frame: under its middle, tucked behind its base */
export const RAIN_LEFT = (CLOUD_WIDTH - RAIN_WIDTH) / 2;
export const RAIN_TOP = 30;

/** Drifting speed, in pixels per second */
const DRIFT_SPEED = 12;
/** Only turn around for a drift that goes this far sideways, not a mostly up-or-down one */
const TURN_DISTANCE = 4;
/** How far it bobs up and down while floating, in pixels, and how fast (radians per second) */
export const BOB = 2;
const BOB_SPEED = 1.8;
/** How long a blink lasts, and the wait between blinks, in seconds */
const BLINK_TIME = 0.15;
const BLINK_GAP: [number, number] = [2, 6];

/** Frowning, squeezing, raining and letting go, in seconds */
const GATHER_TIME = 0.4;
const SQUEEZE_TIME = 0.15;
const RAIN_TIME = 3;
const RELEASE_TIME = 0.15;
/** How fast the first drops fall, in pixels per second */
const FALL_SPEED = 240;
/** How long the rain falls on a letter before it changes colour, in seconds */
const SOAK_TIME = 0.5;
/** While over a letter, how likely it is to start raining, per second */
const RAIN_RATE = 0.15;
/** The shortest dry spell between showers, in seconds */
const RAIN_COOLDOWN = 6;

export type CloudMode = 'float' | 'gather' | 'squeeze' | 'rain' | 'release';

export type CloudState = {
	mode: CloudMode;
	/** The sheet faces right; it's mirrored while drifting left */
	facing: 'left' | 'right';
	/** Top-left corner, in pixels from the top-left of the sky */
	x: number;
	y: number;
	/** Where it's drifting to */
	targetX: number;
	targetY: number;
	/** Seconds in the current mode */
	elapsed: number;
	/** Seconds since it appeared, for bobbing and the rain animation */
	time: number;
	/** Seconds until the next blink; it blinks while this is between -BLINK_TIME and 0 */
	nextBlink: number;
	/** Seconds before it can rain again */
	cooldown: number;
	/** How far the rain falls, from RAIN_TOP to the letter, in pixels */
	rainLength: number;
	/** Whether the rain has reached the letter and coloured it */
	soaked: boolean;
};

/** The size of the sky it floats in, in pixels */
export type Sky = { width: number; height: number };

type Random = () => number;

function between(random: Random, min: number, max: number) {
	return min + random() * (max - min);
}

/** The furthest it can go and still stay wholly in the sky, bobbing included */
function limits(sky: Sky) {
	return {
		maxX: Math.max(0, sky.width - CLOUD_WIDTH),
		minY: BOB,
		maxY: Math.max(BOB, sky.height - CLOUD_HEIGHT - BOB)
	};
}

function pickTarget(state: CloudState, sky: Sky, random: Random): CloudState {
	const { maxX, minY, maxY } = limits(sky);
	const targetX = random() * maxX;
	const sideways = targetX - state.x;
	let facing = state.facing;
	if (Math.abs(sideways) >= TURN_DISTANCE) {
		facing = sideways < 0 ? 'left' : 'right';
	}
	return { ...state, facing, targetX, targetY: between(random, minY, maxY) };
}

export function createCloud(sky: Sky, random: Random = Math.random): CloudState {
	const { maxX, minY, maxY } = limits(sky);
	const x = random() * maxX;
	const y = between(random, minY, maxY);
	return pickTarget(
		{
			mode: 'float',
			facing: 'right',
			x,
			y,
			targetX: x,
			targetY: y,
			elapsed: 0,
			time: 0,
			nextBlink: between(random, ...BLINK_GAP),
			cooldown: RAIN_COOLDOWN / 2,
			rainLength: 0,
			soaked: false
		},
		sky,
		random
	);
}

function drift(state: CloudState, dt: number): CloudState {
	const dx = state.targetX - state.x;
	const dy = state.targetY - state.y;
	const distance = Math.hypot(dx, dy);
	const travel = DRIFT_SPEED * dt;
	if (distance <= travel) {
		return { ...state, x: state.targetX, y: state.targetY };
	}
	return { ...state, x: state.x + (dx / distance) * travel, y: state.y + (dy / distance) * travel };
}

export function step(
	state: CloudState,
	dt: number,
	sky: Sky,
	random: Random = Math.random
): CloudState {
	const { maxX, minY, maxY } = limits(sky);
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
	// Stay in the sky if the window got smaller
	let next: CloudState = {
		...state,
		x: clamp(state.x, 0, maxX),
		y: clamp(state.y, minY, maxY),
		targetX: clamp(state.targetX, 0, maxX),
		targetY: clamp(state.targetY, minY, maxY),
		elapsed: state.elapsed + dt,
		time: state.time + dt,
		cooldown: Math.max(0, state.cooldown - dt)
	};

	switch (next.mode) {
		case 'float': {
			next = drift(next, dt);
			if (next.x === next.targetX && next.y === next.targetY) {
				next = pickTarget(next, sky, random);
			}
			const nextBlink = next.nextBlink - dt;
			return {
				...next,
				nextBlink: nextBlink < -BLINK_TIME ? between(random, ...BLINK_GAP) : nextBlink
			};
		}
		case 'gather':
			return next.elapsed >= GATHER_TIME ? { ...next, mode: 'squeeze', elapsed: 0 } : next;
		case 'squeeze':
			return next.elapsed >= SQUEEZE_TIME ? { ...next, mode: 'rain', elapsed: 0 } : next;
		case 'rain': {
			const reached = next.elapsed >= next.rainLength / FALL_SPEED + SOAK_TIME;
			if (next.elapsed >= RAIN_TIME) {
				return { ...next, mode: 'release', elapsed: 0, soaked: next.soaked || reached };
			}
			return reached ? { ...next, soaked: true } : next;
		}
		case 'release':
			if (next.elapsed < RELEASE_TIME) {
				return next;
			}
			return pickTarget(
				{ ...next, mode: 'float', elapsed: 0, cooldown: RAIN_COOLDOWN },
				sky,
				random
			);
	}
}

/** Whether it feels like raining right now, if there's a letter to rain on */
export function wantsToRain(state: CloudState, dt: number, random: Random = Math.random) {
	return state.mode === 'float' && state.cooldown === 0 && random() < RAIN_RATE * dt;
}

/** Stop drifting and start working up to a shower that falls `length` pixels */
export function startRain(state: CloudState, length: number): CloudState {
	return { ...state, mode: 'gather', elapsed: 0, rainLength: length, soaked: false };
}

const MODE_FRAMES: Record<Exclude<CloudMode, 'float'>, number> = {
	gather: 2,
	squeeze: 3,
	rain: 4,
	release: 3
};

/** Which frame of the cloud sheet to show */
export function cloudFrame(state: CloudState) {
	if (state.mode === 'float') {
		return state.nextBlink <= 0 ? 1 : 0;
	}
	return MODE_FRAMES[state.mode];
}

/** How far the rain has fallen so far, in pixels */
export function rainHeight(state: CloudState) {
	return state.mode === 'rain' ? Math.min(state.rainLength, state.elapsed * FALL_SPEED) : 0;
}

export function rainFrame(state: CloudState) {
	return Math.floor(state.time * RAIN_FPS) % RAIN_FRAMES;
}

/** Its gentle bob, in whole pixels */
export function bobOffset(state: CloudState) {
	return Math.round(Math.sin(state.time * BOB_SPEED) * BOB);
}
