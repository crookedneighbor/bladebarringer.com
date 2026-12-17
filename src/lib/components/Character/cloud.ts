// A little cloud that drifts over the heading, blinks now and then, and
// sometimes rains on the letter beneath it. It can be steered, and it drops by
// to chat with the characters on the ground. Kept free of the DOM, like the
// other characters' logic.

export const CLOUD_NAME = 'Grum';

/** How many times its art's size it's drawn, like the characters, whose 16px frames are drawn at 32 */
export const CLOUD_SCALE = 2;
/** Each cloud frame is 48×40 in the art, drawn at twice that */
export const CLOUD_WIDTH = 48 * CLOUD_SCALE;
export const CLOUD_HEIGHT = 40 * CLOUD_SCALE;
export const CLOUD_FRAMES = 6;
/** The last frame: worn out from carrying someone, a little darker */
const TIRED_FRAME = 5;
/**
 * How far down each frame's cloud starts and stops, which shrinks as it
 * squeezes out rain: the rows in the art, as drawn
 */
export const CLOUD_TOPS = [2, 2, 5, 8, 8, 2].map((row) => row * CLOUD_SCALE);
export const CLOUD_BOTTOMS = [37, 37, 36, 34, 32, 37].map((row) => row * CLOUD_SCALE);
/** How far across its edges are, whichever way it faces: the columns in the art, as drawn */
export const CLOUD_SIDES = { left: 4 * CLOUD_SCALE, right: 44 * CLOUD_SCALE };

/** The rain sheet's frames are 32×16 in the art; the rain tiles downward under the cloud */
export const RAIN_WIDTH = 32 * CLOUD_SCALE;
export const RAIN_HEIGHT = 16 * CLOUD_SCALE;
export const RAIN_FRAMES = 4;
const RAIN_FPS = 10;
/** Where the rain starts, in the cloud's frame: under its middle, tucked behind its base */
export const RAIN_LEFT = (CLOUD_WIDTH - RAIN_WIDTH) / 2;
export const RAIN_TOP = 30 * CLOUD_SCALE;

/** Drifting speed on its own, and a little quicker when steered, in pixels per second */
const DRIFT_SPEED = 12;
export const CONTROLLED_DRIFT_SPEED = 44;
/** How fast it floats over to someone it wants to chat with, in pixels per second */
const APPROACH_SPEED = 30;
/** Only turn around for a drift that goes this far sideways, not a mostly up-or-down one */
const TURN_DISTANCE = 4;
/** How far it bobs up and down, in pixels, and how fast (radians per second) */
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
export const SOAK_TIME = 0.5;
/** While over a letter, how likely it is to start raining on its own, per second */
const RAIN_RATE = 0.15;
/** The shortest dry spell between showers it starts on its own, in seconds */
const RAIN_COOLDOWN = 6;

/** Gap between the cloud and a character it's chatting with, and how high it hovers */
const CHAT_GAP = 4;
const CHAT_HOVER = 6;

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
	/** Seconds before it can rain on its own again */
	cooldown: number;
	/** How far the rain falls, from RAIN_TOP to whatever it lands on, in pixels */
	rainLength: number;
	/** Seconds the rain has been landing on what it's aimed at */
	wet: number;
};

/** The size of the sky it floats in, in pixels */
export type Sky = { width: number; height: number };

/** The keys steering the cloud: arrows or WASD to move, Shift or Space to rain */
export type CloudKeys = {
	left: boolean;
	right: boolean;
	up: boolean;
	down: boolean;
	rain: boolean;
};

type Random = () => number;

function between(random: Random, min: number, max: number) {
	return min + random() * (max - min);
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** The furthest it can go and still stay wholly in the sky, bobbing included */
function limits(sky: Sky) {
	return {
		maxX: Math.max(0, sky.width - CLOUD_WIDTH),
		minY: BOB,
		maxY: Math.max(BOB, sky.height - CLOUD_HEIGHT - BOB)
	};
}

function faceToward(state: CloudState, sideways: number): CloudState['facing'] {
	if (Math.abs(sideways) < TURN_DISTANCE) {
		return state.facing;
	}
	return sideways < 0 ? 'left' : 'right';
}

function pickTarget(state: CloudState, sky: Sky, random: Random): CloudState {
	const { maxX, minY, maxY } = limits(sky);
	const targetX = random() * maxX;
	return {
		...state,
		facing: faceToward(state, targetX - state.x),
		targetX,
		targetY: between(random, minY, maxY)
	};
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
			wet: 0
		},
		sky,
		random
	);
}

/** Move up to `speed * dt` toward a point, landing on it exactly once close enough */
function moveToward(state: CloudState, x: number, y: number, speed: number, dt: number) {
	const dx = x - state.x;
	const dy = y - state.y;
	const distance = Math.hypot(dx, dy);
	const travel = speed * dt;
	if (distance <= travel) {
		return { ...state, x, y };
	}
	return { ...state, x: state.x + (dx / distance) * travel, y: state.y + (dy / distance) * travel };
}

/** Clocks, blinking and staying in the sky: everything that happens whoever's in charge */
function tickTimers(state: CloudState, dt: number, sky: Sky, random: Random): CloudState {
	const { maxX, minY, maxY } = limits(sky);
	const nextBlink = state.nextBlink - dt;
	const reachedRain = state.mode === 'rain' && state.elapsed * FALL_SPEED >= state.rainLength;
	return {
		...state,
		// Stay in the sky if the window got smaller
		x: clamp(state.x, 0, maxX),
		y: clamp(state.y, minY, maxY),
		targetX: clamp(state.targetX, 0, maxX),
		targetY: clamp(state.targetY, minY, maxY),
		elapsed: state.elapsed + dt,
		time: state.time + dt,
		cooldown: Math.max(0, state.cooldown - dt),
		nextBlink: nextBlink < -BLINK_TIME ? between(random, ...BLINK_GAP) : nextBlink,
		wet: reachedRain ? state.wet + dt : state.wet
	};
}

/**
 * Work through a shower: frown, squeeze, rain for as long as `keepRaining`
 * says, then let go. Letting go early skips straight to the end.
 */
function advanceShower(state: CloudState, keepRaining: boolean): CloudState {
	switch (state.mode) {
		case 'float':
			return state;
		case 'gather':
		case 'squeeze':
		case 'rain':
			if (!keepRaining) {
				return { ...state, mode: 'release', elapsed: 0 };
			}
			if (state.mode === 'gather' && state.elapsed >= GATHER_TIME) {
				return { ...state, mode: 'squeeze', elapsed: 0 };
			}
			if (state.mode === 'squeeze' && state.elapsed >= SQUEEZE_TIME) {
				return { ...state, mode: 'rain', elapsed: 0, wet: 0 };
			}
			return state;
		case 'release':
			return state.elapsed >= RELEASE_TIME
				? { ...state, mode: 'float', elapsed: 0, cooldown: RAIN_COOLDOWN }
				: state;
	}
}

/** Advance the cloud by `dt` seconds on its own */
export function step(
	state: CloudState,
	dt: number,
	sky: Sky,
	random: Random = Math.random
): CloudState {
	let next = tickTimers(state, dt, sky, random);
	if (next.mode !== 'float') {
		// A shower it started itself lasts a few seconds
		const shower = advanceShower(next, !(next.mode === 'rain' && next.elapsed >= RAIN_TIME));
		// Head off somewhere new once it's done
		return shower.mode === 'float' ? pickTarget(shower, sky, random) : shower;
	}
	next = moveToward(next, next.targetX, next.targetY, DRIFT_SPEED, dt);
	return next.x === next.targetX && next.y === next.targetY ? pickTarget(next, sky, random) : next;
}

const CLOUD_KEYS: Record<string, keyof CloudKeys> = {
	ArrowLeft: 'left',
	a: 'left',
	A: 'left',
	ArrowRight: 'right',
	d: 'right',
	D: 'right',
	ArrowUp: 'up',
	w: 'up',
	W: 'up',
	ArrowDown: 'down',
	s: 'down',
	S: 'down',
	Shift: 'rain',
	' ': 'rain'
};

/** Which cloud key a keyboard `event.key` controls, if any */
export function cloudKeyFor(key: string): keyof CloudKeys | undefined {
	return Object.hasOwn(CLOUD_KEYS, key) ? CLOUD_KEYS[key] : undefined;
}

/**
 * Advance a steered cloud by `dt` seconds: it floats wherever the keys say,
 * a little quicker than it drifts on its own, and rains in place while Shift
 * or Space is held
 */
export function controlCloud(
	state: CloudState,
	keys: CloudKeys,
	dt: number,
	sky: Sky,
	random: Random = Math.random
): CloudState {
	let next = tickTimers(state, dt, sky, random);
	const { maxX, minY, maxY } = limits(sky);

	// Holding Shift to rain keeps it in place
	const dx = keys.rain ? 0 : Number(keys.right) - Number(keys.left);
	const dy = keys.rain ? 0 : Number(keys.down) - Number(keys.up);
	if (dx !== 0 || dy !== 0) {
		const travel = (CONTROLLED_DRIFT_SPEED * dt) / Math.hypot(dx, dy);
		const x = clamp(next.x + dx * travel, 0, maxX);
		const y = clamp(next.y + dy * travel, minY, maxY);
		next = { ...next, x, y };
		if (dx !== 0) {
			next.facing = dx < 0 ? 'left' : 'right';
		}
	}
	// Stay put when the keys are let go
	next = { ...next, targetX: next.x, targetY: next.y };

	if (keys.rain && next.mode === 'float') {
		return { ...next, mode: 'gather', elapsed: 0, wet: 0 };
	}
	return advanceShower(next, keys.rain);
}

/** Let go of a steered cloud: stop any shower and drift off on its own */
export function releaseCloud(state: CloudState): CloudState {
	const showering = state.mode === 'gather' || state.mode === 'squeeze' || state.mode === 'rain';
	return showering ? { ...state, mode: 'release', elapsed: 0 } : state;
}

/** Whether it feels like raining right now, if there's a letter to rain on */
export function wantsToRain(state: CloudState, dt: number, random: Random = Math.random) {
	return state.mode === 'float' && state.cooldown === 0 && random() < RAIN_RATE * dt;
}

/** Stop drifting and start working up to a shower that falls `length` pixels */
export function startRain(state: CloudState, length: number): CloudState {
	return { ...state, mode: 'gather', elapsed: 0, rainLength: length, wet: 0 };
}

/**
 * Point the rain at what's below now. When that's something new, it starts
 * soaking it from scratch.
 */
export function aimRain(state: CloudState, length: number, changed: boolean): CloudState {
	return { ...state, rainLength: length, wet: changed ? 0 : state.wet };
}

/** Whether the rain has been landing on what's below for long enough to colour it */
export function isSoaked(state: CloudState) {
	return state.mode === 'rain' && state.wet >= SOAK_TIME;
}

/**
 * How long the cloud can carry someone before it's too tired to rise, in
 * seconds: at its steered speed, about two lines of text
 */
export const CARRY_STAMINA = 3;
/** How fast it gets its strength back once it's put them down, against how fast it tires */
const REST_RATE = 1;

/**
 * How much strength the cloud has left after `dt` seconds: it tires while
 * carrying someone and gets its strength back while it isn't
 */
export function tire(stamina: number, carrying: boolean, dt: number) {
	return carrying ? Math.max(0, stamina - dt) : Math.min(CARRY_STAMINA, stamina + dt * REST_RATE);
}

/** Whether it's too tired to rise any more */
export function isTired(stamina: number) {
	return stamina <= 0;
}

/** How long it can sink with someone on board before it has to let them go, in seconds */
export const TIRED_HOLD_TIME = 5;

/** How fast it sinks while it's too tired to hold someone up, in pixels per second */
export const TIRED_SINK_SPEED = 16;
/**
 * How long it stays worn out once it's tired, in seconds, counting the time
 * it spends sinking: it can't pick anyone up again until it's rested
 */
export const TIRED_REST_TIME = 10;

/** Sink slowly under the weight of whoever it's carrying, down to the bottom of the sky */
export function sink(state: CloudState, dt: number, sky: Sky): CloudState {
	const y = Math.min(state.y + TIRED_SINK_SPEED * dt, limits(sky).maxY);
	return { ...state, y, targetY: Math.max(state.targetY, y) };
}

export function isShowering(state: CloudState) {
	return state.mode !== 'float';
}

/**
 * Where the cloud hovers to chat with a character: beside them, on whichever
 * side it's coming from if there's room, just above the ground they stand on.
 * `left` and `size` are the character's in sky pixels; `feet` is how far down
 * the sky their feet are.
 */
export function chatHover(
	cloud: CloudState,
	left: number,
	size: number,
	feet: number,
	sky: Sky
): { x: number; y: number } {
	const { maxX, minY, maxY } = limits(sky);
	const onLeft = left - CHAT_GAP - CLOUD_WIDTH;
	const onRight = left + size + CHAT_GAP;
	const fromLeft = cloud.x + CLOUD_WIDTH / 2 < left + size / 2;
	let x = fromLeft ? onLeft : onRight;
	if (x < 0 || x > maxX) {
		x = fromLeft ? onRight : onLeft;
	}
	return { x: clamp(x, 0, maxX), y: clamp(feet - CHAT_HOVER - CLOUD_HEIGHT, minY, maxY) };
}

/** Float over to a spot to chat, then wait there facing whoever it's talking to */
export function approach(
	state: CloudState,
	spot: { x: number; y: number },
	partnerLeft: number,
	dt: number,
	sky: Sky,
	random: Random = Math.random
): CloudState {
	const next = moveToward(tickTimers(state, dt, sky, random), spot.x, spot.y, APPROACH_SPEED, dt);
	return {
		...next,
		mode: 'float',
		facing: partnerLeft < next.x ? 'left' : 'right',
		targetX: spot.x,
		targetY: spot.y
	};
}

const MODE_FRAMES: Record<Exclude<CloudMode, 'float'>, number> = {
	gather: 2,
	squeeze: 3,
	rain: 4,
	release: 3
};

/** Which frame of the cloud sheet to show */
export function cloudFrame(state: CloudState, tired = false) {
	if (state.mode === 'float') {
		if (tired) {
			return TIRED_FRAME;
		}
		return state.nextBlink <= 0 ? 1 : 0;
	}
	return MODE_FRAMES[state.mode];
}

/** How far the rain has fallen so far, in pixels */
export function rainHeight(state: CloudState) {
	return state.mode === 'rain'
		? Math.max(0, Math.min(state.rainLength, state.elapsed * FALL_SPEED))
		: 0;
}

export function rainFrame(state: CloudState) {
	return Math.floor(state.time * RAIN_FPS) % RAIN_FRAMES;
}

/** Its gentle bob, in whole pixels */
export function bobOffset(state: CloudState) {
	return Math.round(Math.sin(state.time * BOB_SPEED) * BOB);
}
