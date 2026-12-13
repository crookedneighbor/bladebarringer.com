// How Moog gets about: it can't walk or jump, so it curls up its ears,
// squinches its eyes, then lets go, and its ears shoot out to catch hold of
// something above. Caught, they reel it up onto it; missed, they snap back.
// Kept free of the DOM like the characters' other logic.

import type { Ledge } from './character';

/** Which way the ears shoot out: straight up, or up and off to one side */
export type Aim = 'up' | 'left' | 'right';

/** A point, in displayed pixels: `x` across from the left of the strip, `y` up from the grass */
export type Point = { x: number; y: number };

/**
 * How big it is: how wide what it stands on is (its middle is half that from
 * its `x`), and how far up from its feet the top of its head is, where its
 * ears are
 */
export type Body = { width: number; height: number };

export type Grapple = {
	/** Curling up the ears; shooting them out; being reeled in by them; or pulling them back in */
	phase: 'curl' | 'reach' | 'reel' | 'retract';
	aim: Aim;
	/** Seconds in this phase */
	time: number;
	/** Where it was when the ears shot out: its left edge and feet */
	from: Point;
	/** Where it'll stand once it's been reeled up (its left edge and feet), or null for a miss */
	hold: Point | null;
	/** Where the ears reach out to: the spot they catch, or as far as they go */
	tip: Point;
};

/** How long curling the ears all the way up takes, in seconds */
export const CURL_TIME = 0.35;
/** How fast the ears shoot out and snap back, and how fast they reel it in, in pixels per second */
const EAR_SPEED = 700;
const REEL_SPEED = 320;
/** The shortest a reach or reel takes, so even a short one shows */
const SHORTEST = 0.08;
/** Nothing lower than this above its feet is worth reaching for, in pixels */
const MIN_RISE = 8;
/** How far off its aim the ears can still catch something, in radians */
const SPREAD = Math.PI / 6;

/** The way each aim points, as an angle from straight up, clockwise */
const AIM_ANGLES: Record<Aim, number> = { up: 0, left: -Math.PI / 4, right: Math.PI / 4 };

/** Start curling the ears up */
export function curl(aim: Aim): Grapple {
	const nowhere = { x: 0, y: 0 };
	return { phase: 'curl', aim, time: 0, from: nowhere, hold: null, tip: nowhere };
}

/** How far the ears are curled up, from 0 (not at all) to 1 (all the way) */
export function curled(grapple: Grapple) {
	return grapple.phase === 'curl' ? Math.min(1, grapple.time / CURL_TIME) : 1;
}

/**
 * Where on the ledges the ears could catch hold, shot out from `from` (its
 * left edge and feet) in the way it's aiming: the nearest spot within reach
 * and close to that way, as where it'd stand once it's reeled up there.
 * `maxX` is the furthest right its left edge may go.
 */
export function findHold(
	from: Point,
	aim: Aim,
	ledges: Ledge[],
	reach: number,
	maxX: number
): Point | null {
	const angle = AIM_ANGLES[aim];
	let best: { point: Point; distance: number } | null = null;
	for (const ledge of ledges) {
		const rise = ledge.height - from.y;
		if (rise < MIN_RISE || rise > reach) {
			continue;
		}
		const left = Math.max(ledge.left, 0);
		const right = Math.min(ledge.right, maxX);
		if (left > right) {
			continue;
		}
		// The spot on it right along the aim, or the nearest end of it
		const along = from.x + Math.tan(angle) * rise;
		const x = Math.min(Math.max(along, left), right);
		const across = x - from.x;
		const distance = Math.hypot(across, rise);
		const off = Math.abs(Math.atan2(across, rise) - angle);
		if (distance > reach || off > SPREAD) {
			continue;
		}
		if (!best || distance < best.distance) {
			best = { point: { x, y: ledge.height }, distance };
		}
	}
	return best?.point ?? null;
}

/**
 * Let the ears go from `from`: they shoot out to `hold` if there's something
 * to catch, reaching for the middle of where it'll stand, or as far as they
 * reach the way it's aiming
 */
export function release(
	grapple: Grapple,
	from: Point,
	hold: Point | null,
	reach: number,
	body: Body
): Grapple {
	const angle = AIM_ANGLES[grapple.aim];
	const tip = hold
		? { x: hold.x + body.width / 2, y: hold.y }
		: {
				x: from.x + body.width / 2 + Math.sin(angle) * reach,
				y: from.y + body.height + Math.cos(angle) * reach
			};
	return { ...grapple, phase: 'reach', time: 0, from, hold, tip };
}

/** Where the ears start, at the top of its head, standing at `at` */
function headOf(at: Point, body: Body) {
	return { x: at.x + body.width / 2, y: at.y + body.height };
}

/** How long each phase after curling lasts, in seconds */
function durationOf(grapple: Grapple, body: Body) {
	const base = headOf(grapple.from, body);
	const ears = Math.hypot(grapple.tip.x - base.x, grapple.tip.y - base.y);
	if (grapple.phase === 'reel' && grapple.hold) {
		const climb = Math.hypot(grapple.hold.x - grapple.from.x, grapple.hold.y - grapple.from.y);
		return Math.max(SHORTEST, climb / REEL_SPEED);
	}
	return Math.max(SHORTEST, ears / EAR_SPEED);
}

/**
 * Carry on for `dt` seconds. Out at full stretch, caught ears reel it in and
 * missed ones snap back. Gives back null once it's done.
 */
export function advance(grapple: Grapple, dt: number, body: Body): Grapple | null {
	const time = grapple.time + dt;
	if (grapple.phase === 'curl') {
		return { ...grapple, time };
	}
	if (time < durationOf(grapple, body)) {
		return { ...grapple, time };
	}
	if (grapple.phase === 'reach') {
		return { ...grapple, phase: grapple.hold ? 'reel' : 'retract', time: 0 };
	}
	return null;
}

/** How far through its phase it is, from 0 to 1 */
function progress(grapple: Grapple, body: Body) {
	return Math.min(1, grapple.time / durationOf(grapple, body));
}

/** Smooth start and stop, for being reeled in */
function ease(t: number) {
	return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

/** Where it is while being reeled in (its left edge and feet), or null when it's not */
export function reeledTo(grapple: Grapple, body: Body): Point | null {
	if (grapple.phase !== 'reel' || !grapple.hold) {
		return null;
	}
	const t = ease(progress(grapple, body));
	return {
		x: grapple.from.x + (grapple.hold.x - grapple.from.x) * t,
		y: grapple.from.y + (grapple.hold.y - grapple.from.y) * t
	};
}

/**
 * Where the ears reach to now, from the top of its head at `at` (its left
 * edge and feet): out toward the tip, held there while it's reeled in, and
 * back. Null while they're on its head: curled up, or once its head's been
 * reeled up past what they caught, so they've let go.
 */
export function earsTo(grapple: Grapple, at: Point, body: Body): Point | null {
	const base = headOf(at, body);
	const toward = (t: number) => ({
		x: base.x + (grapple.tip.x - base.x) * t,
		y: base.y + (grapple.tip.y - base.y) * t
	});
	switch (grapple.phase) {
		case 'curl':
			return null;
		case 'reach':
			return toward(progress(grapple, body));
		case 'reel':
			return base.y < grapple.tip.y ? grapple.tip : null;
		case 'retract':
			return toward(1 - progress(grapple, body));
	}
}
