// An astronaut drifting about the error page, bouncing off the edges of the
// sky and off anything solid in it, like the letters of the text. The
// pointer pushes her about: knocked hard enough, she goes flying and tumbles,
// then slows back to a drift and rights herself. Kept free of the DOM, like
// her flight across the homepage.

import { ASTRONAUT_HEIGHT, ASTRONAUT_WIDTH } from './flight';

/** How fast she drifts, in pixels per second */
export const DRIFT_SPEED = 80;
/** The fastest a push can send her, in pixels per second */
export const MAX_SPEED = 1500;
/** How much of the pointer's push she takes on: more than all of it, so she gets clear of it */
export const PUSH = 1.2;
/** How long she takes to lose most of the speed she was pushed to past a drift, in seconds */
const SLOW_DOWN = 0.8;

/** How fast the pointer has to be going to set her tumbling, in pixels per second */
export const TUMBLE_SPEED = 500;
/** How fast she can spin, in degrees per second */
const MAX_SPIN = 1080;
/** How long her spin takes to mostly wind down, in seconds */
const SPIN_DOWN = 1.2;
/** Spinning slower than this, in degrees per second, she stops and rights herself */
const SETTLE_SPIN = 40;
/** How long she takes to mostly right herself, in seconds */
const RIGHT_UP = 0.3;

/** The furthest she moves in one go, in pixels, so even flung she can't pass through a letter */
const MOST_PER_STEP = 6;

/** How far around the pointer she feels it, in pixels */
export const POINTER_REACH = 12;

/** The part of the drawing that bumps into things: the suit, not the space around it */
export const HITBOX = { left: 10, top: 4, width: 46, height: 100 };

/** Something in the sky, in pixels from its top left */
export type Box = { x: number; y: number; width: number; height: number };

/**
 * The pointer: where it is in the sky, and how fast it's going across and
 * down, in pixels per second. Swept past quickly, it can skip right over her
 * from one frame to the next, so where it was last frame too, if it's moved.
 */
export type Pointer = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	from?: { x: number; y: number };
};

export type Drifter = {
	/** Her top left corner, in pixels from the top left of the sky */
	x: number;
	y: number;
	/** How fast she goes across and down, in pixels per second */
	vx: number;
	vy: number;
	/** How far she's turned, in degrees clockwise, and how fast she's spinning, in degrees per second */
	angle: number;
	spin: number;
};

/**
 * She bumped into the solid thing at `index`, going this way (-1, 0 or 1
 * across and down), this hard: 1 drifting, more the faster she was going
 */
export type Hit = { index: number; dx: number; dy: number; strength: number };

type Sky = { width: number; height: number };

export function hitboxOf(drifter: { x: number; y: number }): Box {
	return {
		x: drifter.x + HITBOX.left,
		y: drifter.y + HITBOX.top,
		width: HITBOX.width,
		height: HITBOX.height
	};
}

function overlaps(a: Box, b: Box) {
	return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

const speedOf = (drifter: { vx: number; vy: number }) => Math.hypot(drifter.vx, drifter.vy);

/** Her velocity, no faster than `most` */
function atMost(most: number, drifter: Drifter): Drifter {
	return speedOf(drifter) > most ? atSpeed(drifter, most) : drifter;
}

/** Her velocity turned to `speed`, the same way */
function atSpeed(drifter: Drifter, speed: number): Drifter {
	const now = speedOf(drifter);
	return now === 0
		? drifter
		: { ...drifter, vx: (drifter.vx / now) * speed, vy: (drifter.vy / now) * speed };
}

/** How near her drifting speed counts as back to normal after a knock, as a share of it */
const SETTLED_WITHIN = 0.05;

/**
 * Whether she's back to drifting at her usual speed: knocked faster, she
 * slows back towards it, and gets near enough after a while
 */
export function settled(drifter: Drifter) {
	return speedOf(drifter) <= DRIFT_SPEED * (1 + SETTLED_WITHIN);
}

/**
 * Setting off from near the top right of a sky this big, upright, off at an
 * angle (never too flat or too steep) one way or the other
 */
export function launchDrift(sky: Sky, random: () => number = Math.random): Drifter {
	const angle = (Math.PI / 6) * (1 + random());
	const across = random() < 0.5 ? -1 : 1;
	const down = random() < 0.5 ? -1 : 1;
	return {
		x: Math.max(0, sky.width * 0.94 - ASTRONAUT_WIDTH),
		y: Math.max(0, Math.min(sky.height * 0.2, sky.height - ASTRONAUT_HEIGHT)),
		vx: across * DRIFT_SPEED * Math.cos(angle),
		vy: down * DRIFT_SPEED * Math.sin(angle),
		angle: 0,
		spin: 0
	};
}

const AXES = [
	{ at: 'x', speed: 'vx', size: 'width', inset: HITBOX.left, extent: HITBOX.width },
	{ at: 'y', speed: 'vy', size: 'height', inset: HITBOX.top, extent: HITBOX.height }
] as const;

/**
 * Drift on for `dt` seconds. The pointer, if it's touching her, pushes her
 * first. Then she moves, bumping off the edges of the sky and anything solid,
 * and slows back towards a drift and rights herself if she was knocked about.
 */
export function drift(
	drifter: Drifter,
	dt: number,
	sky: Sky,
	solids: Box[],
	pointer: Pointer | null = null
): { drifter: Drifter; hits: Hit[] } {
	let next = pushed(drifter, pointer);
	const hits: Hit[] = [];

	const steps = Math.max(1, Math.ceil((speedOf(next) * dt) / MOST_PER_STEP));
	for (let step = 0; step < steps; step += 1) {
		next = move(next, dt / steps, sky, solids, hits);
	}

	return { drifter: tumble(slowDown(next, dt), dt), hits };
}

/**
 * Move for `dt` seconds. Bumping into the edge of the sky or something solid,
 * she turns back the way she came, across or up and down, and comes away
 * touching it. She moves across first, then up or down, so a bump only turns
 * her back along the way she hit.
 */
function move(drifter: Drifter, dt: number, sky: Sky, solids: Box[], hits: Hit[]): Drifter {
	const next = { ...drifter };
	const strength = Math.max(1, speedOf(drifter) / DRIFT_SPEED);

	for (const { at, speed, size, inset, extent } of AXES) {
		const way = Math.sign(next[speed]);
		next[at] += next[speed] * dt;

		const hitbox = hitboxOf(next);
		const bumped = solids.flatMap((box, index) => (overlaps(hitbox, box) ? [index] : []));
		if (bumped.length > 0) {
			// Back out to the nearest edge of what she went into
			if (way > 0) {
				const edge = Math.min(...bumped.map((index) => solids[index][at]));
				next[at] = edge - extent - inset;
			} else {
				const edge = Math.max(...bumped.map((index) => solids[index][at] + solids[index][size]));
				next[at] = edge - inset;
			}
			next[speed] = -next[speed];
			for (const index of bumped) {
				const towards = at === 'x' ? { dx: way, dy: 0 } : { dx: 0, dy: way };
				hits.push({ index, ...towards, strength });
			}
		}

		// The edges of the sky
		const least = -inset;
		const most = sky[size] - inset - extent;
		if (next[at] < least) {
			next[at] = least;
			next[speed] = Math.abs(next[speed]);
		} else if (next[at] > most) {
			next[at] = most;
			next[speed] = -Math.abs(next[speed]);
		}
	}

	return next;
}

/**
 * The pointer touching her, and the two of them closing in on each other,
 * turns her straight away from it, at the speed she was going, and then
 * carries her along with it the way it was going, a little faster than it
 * was: swiped through, she goes the way of the swipe. Going fast enough, it
 * sets her tumbling, the way it brushed past her. Already getting away from
 * it, she carries on, so she's never stuck to it, and it can follow her to
 * keep pushing her along.
 */
function pushed(drifter: Drifter, pointer: Pointer | null): Drifter {
	if (!pointer) {
		return drifter;
	}
	const hitbox = hitboxOf(drifter);
	const middle = { x: hitbox.x + hitbox.width / 2, y: hitbox.y + hitbox.height / 2 };
	// Where the pointer came closest to her on its way here
	const at = nearestOnPath(pointer.from ?? pointer, pointer, middle);
	// The nearest point of her to that
	const nearestX = Math.max(hitbox.x, Math.min(at.x, hitbox.x + hitbox.width));
	const nearestY = Math.max(hitbox.y, Math.min(at.y, hitbox.y + hitbox.height));
	if (Math.hypot(at.x - nearestX, at.y - nearestY) > POINTER_REACH) {
		return drifter;
	}

	// Which way is away from the pointer, from it to the middle of her
	const away = awayFrom(middle, at, pointer);
	if (!away) {
		return drifter;
	}

	// Whether they're closing in: a still pointer, if she's drifting into it; a
	// moving one, unless she's getting away from it, the way it's going, faster
	const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
	const towards =
		pointerSpeed > 0 ? { x: pointer.vx / pointerSpeed, y: pointer.vy / pointerSpeed } : away;
	const closing =
		pointerSpeed > 0
			? (pointer.vx - drifter.vx) * towards.x + (pointer.vy - drifter.vy) * towards.y > 0
			: drifter.vx * away.x + drifter.vy * away.y < 0;
	if (!closing) {
		return drifter;
	}

	const turned = speedOf(drifter);
	const knocked = atMost(MAX_SPEED, {
		...drifter,
		vx: away.x * turned + pointer.vx * PUSH,
		vy: away.y * turned + pointer.vy * PUSH
	});

	if (pointerSpeed < TUMBLE_SPEED) {
		return knocked;
	}
	// Brushed past one way or the other, she spins that way; hit square on,
	// she heels over the way she's sent
	const across = away.x * pointer.vy - away.y * pointer.vx;
	const way = Math.abs(across) > pointerSpeed * 0.2 ? Math.sign(across) : Math.sign(away.x) || 1;
	return { ...knocked, spin: way * Math.min(MAX_SPIN, pointerSpeed) };
}

type Spot = { x: number; y: number };

/**
 * Which way is away from the pointer at `at`, for her `middle`, as a step of
 * one pixel. Right through the middle of her, it's the way the pointer was
 * going; a still pointer there doesn't push her any way at all.
 */
function awayFrom(middle: Spot, at: Spot, pointer: Pointer): Spot | null {
	const awayX = middle.x - at.x;
	const awayY = middle.y - at.y;
	const distance = Math.hypot(awayX, awayY);
	if (distance > 0) {
		return { x: awayX / distance, y: awayY / distance };
	}
	const pointerSpeed = Math.hypot(pointer.vx, pointer.vy);
	if (pointerSpeed > 0) {
		return { x: pointer.vx / pointerSpeed, y: pointer.vy / pointerSpeed };
	}
	return null;
}

/** The spot on the straight path from `from` to `to` that's nearest `point` */
function nearestOnPath(from: Spot, to: Spot, point: Spot): Spot {
	const pathX = to.x - from.x;
	const pathY = to.y - from.y;
	const length = pathX * pathX + pathY * pathY;
	if (length === 0) {
		return to;
	}
	const along = ((point.x - from.x) * pathX + (point.y - from.y) * pathY) / length;
	const clamped = Math.max(0, Math.min(1, along));
	return { x: from.x + pathX * clamped, y: from.y + pathY * clamped };
}

/** Going faster than a drift, she eases back down to one */
function slowDown(drifter: Drifter, dt: number): Drifter {
	const speed = speedOf(drifter);
	if (speed <= DRIFT_SPEED) {
		return drifter;
	}
	return atSpeed(drifter, DRIFT_SPEED + (speed - DRIFT_SPEED) * Math.exp(-dt / SLOW_DOWN));
}

/** Spinning, she turns, and her spin winds down; once it's slow enough, she rights herself */
function tumble(drifter: Drifter, dt: number): Drifter {
	if (Math.abs(drifter.spin) >= SETTLE_SPIN) {
		return {
			...drifter,
			angle: drifter.angle + drifter.spin * dt,
			spin: drifter.spin * Math.exp(-dt / SPIN_DOWN)
		};
	}
	// The nearest way up, so she doesn't spin back round the way she came
	const upright = Math.round(drifter.angle / 360) * 360;
	const angle = upright + (drifter.angle - upright) * Math.exp(-dt / RIGHT_UP);
	return { ...drifter, spin: 0, angle: Math.abs(angle - upright) < 0.5 ? 0 : angle - upright };
}

/** Where the pointer was at a moment, on the screen, in pixels, and when, in milliseconds */
export type PointerSample = { x: number; y: number; time: number };

/** How far back to look to see how fast the pointer's going, in milliseconds */
const SPEED_WINDOW = 60;
/** The least time to measure the pointer over: moves closer together than this say little */
const SHORTEST_SPAN = 12;
/** How long the pointer has to stay put to count as still, in milliseconds */
export const STILL_AFTER = 80;

/**
 * The pointer's moves to keep, with a new one: those in the last little
 * while, and the one before them, to measure from
 */
export function keepSamples(samples: PointerSample[], latest: PointerSample): PointerSample[] {
	const all = [...samples, latest];
	const recent = all.findIndex((sample) => sample.time >= latest.time - SPEED_WINDOW);
	return all.slice(Math.max(0, recent - 1));
}

/**
 * How fast the pointer's going, across and down, in pixels per second, from
 * its last few moves: over a little while, not just the last two, since a
 * mouse that reports often moves a pixel or two at a time, very quickly.
 * Still for a moment, it isn't going anywhere.
 */
export function pointerVelocity(samples: PointerSample[], now: number): { vx: number; vy: number } {
	const first = samples[0];
	const last = samples.at(-1);
	if (!first || !last || now - last.time > STILL_AFTER) {
		return { vx: 0, vy: 0 };
	}
	const span = last.time - first.time;
	if (span < SHORTEST_SPAN) {
		return { vx: 0, vy: 0 };
	}
	return { vx: ((last.x - first.x) / span) * 1000, vy: ((last.y - first.y) / span) * 1000 };
}
