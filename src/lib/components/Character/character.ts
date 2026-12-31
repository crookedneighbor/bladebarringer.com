// Movement and animation logic for the characters who wander the grass strip.
// Kept free of the DOM so it can be tested by stepping time forward by hand.

export type Facing = 'left' | 'right';
export type Mode = 'idle' | 'walk' | 'fallAsleep' | 'asleep' | 'wakeUp';

export type CharacterState = {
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
	/** Standing on the grass or a ledge, rather than jumping or falling */
	grounded: boolean;
	/**
	 * Sideways speed while the player steers, in displayed pixels per second,
	 * so they speed up and slow down rather than starting and stopping dead
	 */
	vx?: number;
	/** Seconds left to jump anyway, just after walking off the edge of something */
	coyote?: number;
	/** Seconds left of a jump the player pressed a moment before they could take it, say just before landing */
	buffered?: number;
};

/**
 * Something to stand on above the grass, like a link's underline. Ledges are
 * one-way: characters pass up through them and only land coming down.
 */
export type Ledge = {
	/** The range of `x` (the sprite's left edge) where a character is over the ledge */
	left: number;
	right: number;
	/** How far the top of the ledge is above the grass, in displayed pixels */
	height: number;
};

/** How far a ledge can shift (say, as fonts load) before a character standing on it falls */
const LEDGE_TOLERANCE = 4;

export function isOver(ledge: Ledge, x: number) {
	return x >= ledge.left && x <= ledge.right;
}

/** Each frame is 16×16 in a sprite sheet */
export const FRAME_SIZE = 16;

/** A run of frames side by side on one row of a sprite sheet */
export type Strip = {
	row: number;
	/** Column of the first frame */
	start: number;
	count: number;
	fps: number;
	/**
	 * Which way the frames face. They're mirrored to face the other way;
	 * frames that face the viewer are never mirrored.
	 */
	faces: 'left' | 'right' | 'front';
};

/** One strip for both directions, or a strip for each */
export type Directional = Strip | { left: Strip; right: Strip };

export type CharacterSprite = {
	name: string;
	/** Path to the sprite sheet */
	src: string;
	/** Size of the sprite sheet, in frames */
	columns: number;
	rows: number;
	idle: Directional;
	walk: Directional;
	/** Leave out for characters who don't sleep */
	sleep?: {
		/** Played once to fall asleep, and backwards to wake up */
		fallAsleep: Directional;
		/** Looped while asleep */
		asleep: Directional;
	};
	jump: Jump;
	/** For characters who can ooze up the side of a letter, how fast, in displayed pixels per second */
	climb?: { speed: number };
	/** Whether they go and give friends who can't jump high a lift, when they're stuck on the grass */
	givesLifts?: boolean;
	/** Leave out for the usual walking pace */
	speed?: Speed;
	/**
	 * How high above their feet someone riding on their head stands, in
	 * displayed pixels; leave out for the usual height
	 */
	rideHeight?: number;
	/** Shown while someone's carrying them; leave out to keep their other frames */
	held?: Directional;
	/** Leave out to keep the idle or walk frames while in the air */
	air?: {
		/** Played once from takeoff to the top of the jump */
		rising: Directional;
		/** Played once from the top of the jump, holding the last frame until landing */
		falling: Directional;
	};
};

export type Jump = {
	/** How high a jump goes, in displayed pixels */
	height: number;
	/** Seconds from leaving the grass to landing again */
	time: number;
	/**
	 * How often they jump on their own while wandering, on average per second.
	 * They only do it when there's a ledge right above them to land on.
	 */
	wanderRate?: number;
	/**
	 * How far above the top of their jump they can still pull themselves up
	 * onto a ledge, in displayed pixels; leave out for none
	 */
	mantle?: number;
};

export function stripFor(animation: Directional, facing: Facing): Strip {
	return 'left' in animation ? animation[facing] : animation;
}

/** How long falling asleep (or waking up) takes, in seconds */
export function sleepTransitionTime(sprite: CharacterSprite, facing: Facing) {
	if (!sprite.sleep) {
		return 0;
	}
	const strip = stripFor(sprite.sleep.fallAsleep, facing);
	return strip.count / strip.fps;
}

/** In displayed pixels per second */
export type Speed = {
	/** Walking around on their own. The walk frames' fps are set for this pace. */
	wander: number;
	/** A bit quicker when the player is steering */
	controlled: number;
};

/** The usual walking pace, in displayed pixels per second */
export const WALK_SPEED = 32;
export const CONTROLLED_WALK_SPEED = 48;
const DEFAULT_SPEED: Speed = { wander: WALK_SPEED, controlled: CONTROLLED_WALK_SPEED };
/** Shortest walk worth taking, in displayed pixels */
const MIN_WALK_DISTANCE = 48;
/** Chance a walk that starts up on a ledge stays on it, rather than heading anywhere and falling off */
export const STAY_ON_LEDGE = 0.85;
/** Chance of falling asleep each time a walk ends */
const SLEEP_CHANCE = 0.35;
/** Chance a nap's a long one, for a minute or more, rather than a few seconds */
export const LONG_NAP_CHANCE = 1 / 8;
/** How likely someone being carried is to nod off, per second */
export const DOZE_RATE = 0.04;

/** How long a nap lasts, in seconds: usually a few, now and then a minute or more */
export function napLength(random: Random) {
	return random() < LONG_NAP_CHANCE ? between(random, 60, 90) : between(random, 5, 10);
}

export function isAirborne(state: CharacterState) {
	return !state.grounded;
}

/** How long a character stays squashed after landing, in seconds */
export const LANDING_SQUASH_TIME = 0.18;
/** How long a character stays stretched after taking off, in seconds */
export const JUMP_STRETCH_TIME = 0.12;

export type Shape = 'normal' | 'stretch' | 'squash';

/** Whether the character is stretched from a jump or squashed from a landing */
export function shapeFor(state: CharacterState): Shape {
	if (state.squash > 0) {
		return 'squash';
	}
	if (state.stretch > 0) {
		return 'stretch';
	}
	return 'normal';
}

/**
 * How long after walking off the edge of something a jump still works, in
 * seconds, so a jump pressed a moment too late isn't lost
 */
export const COYOTE_TIME = 0.1;
/**
 * How long before landing a jump the player presses still counts, in
 * seconds: it happens as they land, rather than being lost
 */
export const JUMP_BUFFER = 0.1;
/** How long the player's character takes to get up to full speed, in seconds */
export const ACCELERATION_TIME = 0.15;
/** How long they take to stop, or to turn around, in seconds */
export const DECELERATION_TIME = 0.1;
/** How much less grip they have in the air, speeding up and slowing down */
export const AIR_CONTROL = 0.6;
/**
 * How much harder gravity pulls once the player lets go of jump on the way
 * up: let go at once, and the jump reaches a third of its full height
 */
export const JUMP_CUT = 3;

// The gravity and launch speed that give a jump its height and airtime
function gravityFor(jump: Jump) {
	return (8 * jump.height) / jump.time ** 2;
}

/** Whether they're on the way up from a jump */
export function isRising(state: CharacterState) {
	return isAirborne(state) && state.vy > 0;
}

/** Hit their head on something from below: the climb stops and they fall back down */
export function bonk(state: CharacterState): CharacterState {
	return isRising(state) ? { ...state, vy: 0, stretch: 0 } : state;
}

/** Leave the grass with a little stretch */
function launch(state: CharacterState, jump: Jump): CharacterState {
	const vy = (4 * jump.height) / jump.time;
	return {
		...state,
		vy,
		grounded: false,
		squash: 0,
		stretch: JUMP_STRETCH_TIME,
		coyote: 0,
		buffered: 0
	};
}

/** How high a little hop is, in displayed pixels: barely off the ground */
export const HOP_HEIGHT = 5;

/**
 * Perking up, as when they notice something: a little hop on the spot, or,
 * up on an underline, a little squash, so they don't take off from it and
 * land on it again (which would count as getting up there). Only when they're
 * up and about and standing on something.
 */
export function perkUp(state: CharacterState, jump: Jump): CharacterState {
	if (isAirborne(state) || (state.mode !== 'idle' && state.mode !== 'walk')) {
		return state;
	}
	if (state.y > 0) {
		return { ...state, squash: LANDING_SQUASH_TIME };
	}
	return {
		...state,
		vy: Math.sqrt(2 * gravityFor(jump) * HOP_HEIGHT),
		grounded: false,
		squash: 0,
		stretch: JUMP_STRETCH_TIME
	};
}

/**
 * Rise and fall under gravity, landing on the grass or on a ledge on the way
 * down (squashing a little), and falling when walking off the end of a ledge.
 */
function applyGravity(
	state: CharacterState,
	jump: Jump,
	dt: number,
	ledges: Ledge[],
	gravityScale = 1
): CharacterState {
	const squash = Math.max(0, state.squash - dt);
	const stretch = Math.max(0, state.stretch - dt);

	if (state.grounded) {
		if (state.y === 0) {
			return { ...state, squash, stretch };
		}
		// Standing on a ledge: stay on it (following it if it shifted a little),
		// or step off the end and start falling. Of any close by, the one they're
		// right on, so riding past an underline doesn't put them on it.
		const ledge = ledges
			.filter((l) => isOver(l, state.x) && Math.abs(l.height - state.y) <= LEDGE_TOLERANCE)
			.reduce<Ledge | undefined>(
				(best, l) =>
					!best || Math.abs(l.height - state.y) < Math.abs(best.height - state.y) ? l : best,
				undefined
			);
		return ledge
			? { ...state, y: ledge.height, squash, stretch }
			: { ...state, vy: 0, grounded: false, squash, stretch, coyote: COYOTE_TIME };
	}

	const vy = state.vy - gravityFor(jump) * gravityScale * dt;
	const coyote = Math.max(0, (state.coyote ?? 0) - dt);
	const y = state.y + ((state.vy + vy) / 2) * dt;
	const landed = { vy: 0, grounded: true, squash: LANDING_SQUASH_TIME, stretch: 0 };

	// At the top of the jump, pull up onto a ledge just out of reach
	const mantle = jump.mantle ?? 0;
	if (mantle > 0 && state.vy > 0 && vy <= 0) {
		const ledge = ledges
			.filter((l) => isOver(l, state.x) && l.height > y && l.height <= y + mantle)
			.reduce<Ledge | undefined>((low, l) => (!low || l.height < low.height ? l : low), undefined);
		if (ledge) {
			return { ...state, ...landed, y: ledge.height };
		}
	}

	// Only land on a ledge while coming down onto it from above
	if (vy <= 0) {
		const crossed = ledges.filter(
			(l) => isOver(l, state.x) && state.y >= l.height && y <= l.height
		);
		const highest = Math.max(0, ...crossed.map((l) => l.height));
		if (y <= highest) {
			return { ...state, ...landed, y: highest };
		}
	}
	return { ...state, y, vy, squash, stretch, coyote };
}

type Random = () => number;

function between(random: Random, min: number, max: number) {
	return min + random() * (max - min);
}

function idleFor(state: CharacterState, duration: number): CharacterState {
	return { ...state, mode: 'idle', elapsed: 0, duration };
}

function startWalk(
	state: CharacterState,
	maxX: number,
	random: Random,
	ledges: Ledge[] = []
): CharacterState {
	// Up on something, they mostly walk along it, so they don't get up only to fall straight off
	const footing =
		state.grounded && state.y > 0
			? ledges.find((l) => isOver(l, state.x) && Math.abs(l.height - state.y) < 1)
			: undefined;
	if (footing && random() < STAY_ON_LEDGE) {
		const targetX = between(random, Math.max(0, footing.left), Math.min(maxX, footing.right));
		const facing = targetX < state.x ? 'left' : 'right';
		return { ...state, mode: 'walk', facing, targetX, elapsed: 0, duration: 0 };
	}
	let targetX = between(random, 0, maxX);
	// Walking a few pixels looks like a twitch, so head further when there's room
	if (Math.abs(targetX - state.x) < MIN_WALK_DISTANCE && maxX > MIN_WALK_DISTANCE * 2) {
		targetX = state.x < maxX / 2 ? state.x + MIN_WALK_DISTANCE : state.x - MIN_WALK_DISTANCE;
	}
	const facing = targetX < state.x ? 'left' : 'right';
	return { ...state, mode: 'walk', facing, targetX, elapsed: 0, duration: 0 };
}

export function createCharacter(maxX: number, random: Random = Math.random): CharacterState {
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
		stretch: 0,
		grounded: true
	};
}

/**
 * Advance a wandering character by `dt` seconds. `maxX` is the furthest right
 * the sprite's left edge may go (strip width minus sprite width).
 */
export function step(
	state: CharacterState,
	sprite: CharacterSprite,
	dt: number,
	maxX: number,
	random: Random = Math.random,
	ledges: Ledge[] = []
): CharacterState {
	const limit = Math.max(0, maxX);
	// Keep the character on screen if the window got narrower, and land any
	// jump that was still going when the player let go
	let next: CharacterState = applyGravity(
		{
			...state,
			x: Math.min(state.x, limit),
			targetX: Math.min(state.targetX, limit),
			elapsed: state.elapsed + dt
		},
		sprite.jump,
		dt,
		ledges
	);
	const sleepTransition = sleepTransitionTime(sprite, next.facing);

	// Some characters hop now and then while they're up and about, but only up
	// onto a ledge right above them that a jump can reach, pulling up included
	const wanderRate = sprite.jump.wanderRate ?? 0;
	const awake = next.mode === 'idle' || next.mode === 'walk';
	const reach = sprite.jump.height + (sprite.jump.mantle ?? 0);
	const ledgeAbove = ledges.some(
		(l) => isOver(l, next.x) && l.height > next.y && l.height - next.y <= reach
	);
	if (wanderRate > 0 && awake && ledgeAbove && !isAirborne(next) && random() < wanderRate * dt) {
		next = launch(next, sprite.jump);
	}

	switch (next.mode) {
		case 'walk': {
			const distance = next.targetX - next.x;
			const travel = (sprite.speed ?? DEFAULT_SPEED).wander * dt;
			if (Math.abs(distance) > travel) {
				return { ...next, x: next.x + Math.sign(distance) * travel };
			}
			next = { ...next, x: next.targetX };
			if (sprite.sleep && !isAirborne(next) && random() < SLEEP_CHANCE) {
				return { ...next, mode: 'fallAsleep', elapsed: 0, duration: sleepTransition };
			}
			return idleFor(next, between(random, 1.5, 4));
		}
		case 'idle':
			return next.elapsed >= next.duration ? startWalk(next, limit, random, ledges) : next;
		case 'fallAsleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'asleep', elapsed: 0, duration: napLength(random) }
				: next;
		case 'asleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'wakeUp', elapsed: 0, duration: sleepTransition }
				: next;
		case 'wakeUp':
			return next.elapsed >= next.duration ? idleFor(next, between(random, 1, 2)) : next;
	}
}

/**
 * Someone being carried, and not moving themselves: now and then they nod
 * off, sleep a while, and wake up again. Only what they're doing changes, as
 * whoever's carrying them moves them. Awake and not nodding off, they're
 * given back as they were (the same object), to be moved the usual way.
 */
export function doze(
	state: CharacterState,
	sprite: CharacterSprite,
	dt: number,
	random: Random = Math.random
): CharacterState {
	if (!sprite.sleep) {
		return state;
	}
	const sleepTransition = sleepTransitionTime(sprite, state.facing);
	const next = { ...state, elapsed: state.elapsed + dt };
	switch (state.mode) {
		case 'fallAsleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'asleep', elapsed: 0, duration: napLength(random) }
				: next;
		case 'asleep':
			return next.elapsed >= next.duration
				? { ...next, mode: 'wakeUp', elapsed: 0, duration: sleepTransition }
				: next;
		case 'wakeUp':
			return next.elapsed >= next.duration ? idleFor(next, Infinity) : next;
		default:
			return random() < DOZE_RATE * dt
				? { ...next, mode: 'fallAsleep', elapsed: 0, duration: sleepTransition }
				: state;
	}
}

/**
 * Drop through whatever they're standing on, to land on the next thing below
 * or the grass. Starting just below it means they don't land on it again.
 */
export function dropThrough(state: CharacterState): CharacterState {
	return state.grounded && state.y > 0
		? { ...state, y: state.y - 0.01, vy: 0, grounded: false, coyote: 0 }
		: state;
}

// Player control. While controlled, a character only does what the keys say:
// they idle and sleep for as long as the player likes, so durations are Infinity.

export type HeldKeys = {
	left: boolean;
	right: boolean;
	/** The down key: sleep, or drop through a ledge for characters who don't sleep */
	sleep: boolean;
	/** True for one step after the jump key is pressed, not while it's held */
	jump: boolean;
	/**
	 * Whether the jump key is still held down: let go on the way up, and the
	 * player's jump is cut short. Only the player's jumps are.
	 */
	jumpHeld?: boolean;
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
	' ': 'jump',
	ArrowDown: 'sleep',
	s: 'sleep',
	S: 'sleep'
};

/** Which held key a keyboard `event.key` controls, if any */
export function controlKeyFor(key: string): keyof HeldKeys | undefined {
	return Object.hasOwn(CONTROL_KEYS, key) ? CONTROL_KEYS[key] : undefined;
}

/** Move `speed` toward `target` by at most `change` */
function approach(speed: number, target: number, change: number) {
	return speed < target ? Math.min(target, speed + change) : Math.max(target, speed - change);
}

/**
 * The player's character's sideways speed after `dt` seconds of heading for
 * `target`: speeding up, or slowing down to stop or turn around, with less
 * grip in the air
 */
export function accelerate(
	speed: number,
	target: number,
	fullSpeed: number,
	airborne: boolean,
	dt: number
) {
	const slowing = target === 0 || Math.sign(target) !== Math.sign(speed);
	const time = slowing && speed !== 0 ? DECELERATION_TIME : ACCELERATION_TIME;
	const grip = airborne ? AIR_CONTROL : 1;
	return approach(speed, target, (fullSpeed / time) * grip * dt);
}

/**
 * Advance a controlled character by `dt` seconds. Holding sleep wins over
 * moving; holding both directions cancels out. They can steer in the air, but
 * can only jump while standing (or just after stepping off something) and only
 * fall asleep once they've landed. The `player` speeds up and slows down, and
 * jumps lower for a tap of the key than for holding it.
 */
export function control(
	state: CharacterState,
	sprite: CharacterSprite,
	keys: HeldKeys,
	dt: number,
	maxX: number,
	ledges: Ledge[] = [],
	player = false
): CharacterState {
	const limit = Math.max(0, maxX);
	const cut = player && !keys.jumpHeld && isRising(state);
	let next: CharacterState = applyGravity(
		{
			...state,
			x: Math.min(state.x, limit),
			targetX: Math.min(state.targetX, limit),
			elapsed: state.elapsed + dt
		},
		sprite.jump,
		dt,
		ledges,
		cut ? JUMP_CUT : 1
	);
	const sleepTransition = sleepTransitionTime(sprite, next.facing);

	const awake = next.mode === 'idle' || next.mode === 'walk';
	const footed = !isAirborne(next) || (next.coyote ?? 0) > 0;
	// The player's jump keeps a moment for when they can take it
	const buffered = player ? Math.max(keys.jump ? JUMP_BUFFER : 0, (state.buffered ?? 0) - dt) : 0;
	if ((keys.jump || buffered > 0) && awake && footed) {
		next = launch(next, sprite.jump);
	} else if (buffered > 0 || next.buffered) {
		next = { ...next, buffered };
	}

	// Characters who don't sleep use the down key to drop through the ledge
	// they're standing on. Starting just below it means they don't land on it again.
	if (keys.sleep && !sprite.sleep && !isAirborne(next) && next.y > 0) {
		next = dropThrough(next);
	}

	if (keys.sleep && sprite.sleep && !isAirborne(next)) {
		next = { ...next, vx: 0 };
		switch (next.mode) {
			case 'asleep':
				return next;
			case 'fallAsleep':
				return next.elapsed >= next.duration
					? { ...next, mode: 'asleep', elapsed: 0, duration: Infinity }
					: next;
			default:
				return { ...next, mode: 'fallAsleep', elapsed: 0, duration: sleepTransition };
		}
	}

	if (next.mode === 'asleep' || next.mode === 'fallAsleep') {
		return { ...next, mode: 'wakeUp', elapsed: 0, duration: sleepTransition };
	}
	// Let them finish waking up before they go anywhere
	if (next.mode === 'wakeUp' && next.elapsed < next.duration) {
		return next;
	}

	const direction = Number(keys.right) - Number(keys.left);
	if (player) {
		return steer(state, next, sprite, direction, dt, limit);
	}
	if (direction !== 0) {
		const facing = direction < 0 ? 'left' : 'right';
		const speed = sprite.speed ?? DEFAULT_SPEED;
		const x = Math.min(Math.max(next.x + direction * speed.controlled * dt, 0), limit);
		// Pushing against the edge: face that way but stand still
		if (x === next.x) {
			return next.mode === 'idle' && next.facing === facing
				? next
				: { ...idleFor(next, Infinity), facing };
		}
		// Play the walk frames faster to match the faster pace
		const elapsed =
			next.mode === 'walk' && next.facing === facing
				? state.elapsed + dt * (speed.controlled / speed.wander)
				: 0;
		return { ...next, mode: 'walk', facing, x, targetX: x, elapsed, duration: 0 };
	}

	return next.mode === 'idle' ? { ...next, duration: Infinity } : idleFor(next, Infinity);
}

/** The player walking: speeding up, slowing down, and turning around */
function steer(
	state: CharacterState,
	next: CharacterState,
	sprite: CharacterSprite,
	direction: number,
	dt: number,
	limit: number
): CharacterState {
	const speed = sprite.speed ?? DEFAULT_SPEED;
	const vx = accelerate(
		next.vx ?? 0,
		direction * speed.controlled,
		speed.controlled,
		isAirborne(next),
		dt
	);
	let facing = next.facing;
	if (direction !== 0) {
		facing = direction < 0 ? 'left' : 'right';
	}
	const x = Math.min(Math.max(next.x + vx * dt, 0), limit);
	// Stopped, or pushing against the edge: face that way but stand still
	if (x === next.x) {
		const stopped = { ...next, vx: 0 };
		return stopped.mode === 'idle' && stopped.facing === facing
			? { ...stopped, duration: Infinity }
			: { ...idleFor(stopped, Infinity), facing };
	}
	// Play the walk frames as fast as they're going
	const elapsed =
		next.mode === 'walk' && next.facing === facing
			? state.elapsed + dt * (Math.abs(vx) / speed.wander)
			: 0;
	return { ...next, mode: 'walk', facing, x, targetX: x, vx, elapsed, duration: 0 };
}

/** Hand a character back to wandering on their own after the player lets go */
export function releaseControl(
	state: CharacterState,
	random: Random = Math.random
): CharacterState {
	state = { ...state, vx: 0 };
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
	/** Whether to flip the frame to face the other way */
	mirror: boolean;
};

function frameIn(strip: Strip, index: number, facing: Facing): Frame {
	return {
		row: strip.row,
		column: strip.start + index,
		mirror: strip.faces !== 'front' && strip.faces !== facing
	};
}

/**
 * Which frame of the sprite sheet to show; `held` while someone's carrying
 * them. Asleep, or nodding off or waking up, they show their sleep frames even
 * while carried.
 */
export function frameFor(state: CharacterState, sprite: CharacterSprite, held = false): Frame {
	const { facing, elapsed } = state;

	const loop = (animation: Directional) => {
		const strip = stripFor(animation, facing);
		return frameIn(strip, Math.floor(elapsed * strip.fps) % strip.count, facing);
	};
	const fallingAsleep = (animation: Directional) => {
		const strip = stripFor(animation, facing);
		const index = Math.min(Math.floor(elapsed * strip.fps), strip.count - 1);
		return { strip, index };
	};

	const sleeping = sprite.sleep && state.mode !== 'idle' && state.mode !== 'walk';
	if (held && sprite.held && !sleeping) {
		return loop(sprite.held);
	}

	// Jump frames, for characters who have them, timed from takeoff and from the top
	if (sprite.air && isAirborne(state)) {
		const gravity = gravityFor(sprite.jump);
		const launchSpeed = (4 * sprite.jump.height) / sprite.jump.time;
		const rising = state.vy > 0;
		const seconds = rising ? (launchSpeed - state.vy) / gravity : -state.vy / gravity;
		const strip = stripFor(rising ? sprite.air.rising : sprite.air.falling, facing);
		const index = Math.min(Math.floor(seconds * strip.fps), strip.count - 1);
		return frameIn(strip, index, facing);
	}

	const { mode } = state;
	const { sleep } = sprite;
	if (mode === 'idle' || mode === 'walk') {
		return loop(sprite[mode]);
	}
	// Characters who don't sleep never get into the sleep modes, but idle just in case
	if (!sleep) {
		return loop(sprite.idle);
	}

	switch (mode) {
		case 'asleep':
			return loop(sleep.asleep);
		case 'fallAsleep': {
			const { strip, index } = fallingAsleep(sleep.fallAsleep);
			return frameIn(strip, index, facing);
		}
		case 'wakeUp': {
			// Falling asleep, played backwards
			const { strip, index } = fallingAsleep(sleep.fallAsleep);
			return frameIn(strip, strip.count - 1 - index, facing);
		}
	}
}
