// An astronaut's flight across the window, behind the text: in from one side
// and out the other, swaying up and down on the way. It can be caught and
// carried for a while, then kicks off again from wherever it was let go.
// Kept free of the DOM, like the characters' logic.

/** How big the astronaut is drawn, in pixels */
export const ASTRONAUT_WIDTH = 66;
export const ASTRONAUT_HEIGHT = 109.5;

/** How long a flight across the window takes, in seconds */
const FLIGHT = { min: 3.5, max: 5 };
/** Drawn to something worth seeing, it heads straight there, quickly */
const AIMED_FLIGHT = 2.5;

export type Flight = {
	id: number;
	/** Flying right to left, so facing left */
	leftward: boolean;
	/** Its left edge, in pixels from the left of the sky */
	x: number;
	/** The top of its path, before swaying, in pixels from the top of the sky */
	y: number;
	/** How fast it goes across and down, in pixels per second */
	vx: number;
	vy: number;
	/** How far it sways up and down along the way, in pixels, and how long each sway takes */
	sway: number;
	swayTime: number;
	/** How long it's been flying, in seconds */
	time: number;
	/** How much longer it's being carried, in seconds: 0 when it isn't */
	held: number;
	/** Whether it's been caught already on this flight: once is enough */
	caught: boolean;
	/** Whether it's heading straight for a spot, rather than wandering past */
	aimed: boolean;
};

type Sky = { width: number; height: number };

const between = (min: number, max: number, random: () => number) => min + random() * (max - min);

/**
 * A new flight across a sky this big, starting just out of sight. Aimed at a
 * height (in pixels from the top of the sky), it flies level and fast through
 * it; otherwise it wanders past somewhere in the top part of the sky.
 */
export function launch(
	id: number,
	sky: Sky,
	aim: number | null = null,
	random: () => number = Math.random
): Flight {
	const leftward = random() < 0.5;
	const aimed = aim !== null;
	const duration = aimed ? AIMED_FLIGHT : between(FLIGHT.min, FLIGHT.max, random);
	const across = sky.width + ASTRONAUT_WIDTH;
	const rise = aimed ? 0 : between(-80, 60, random);
	const sway = aimed ? 6 : between(25, 60, random);
	// Low enough that drifting up and swaying never takes its head out of the top
	const highest = Math.max(0, -rise) + sway / 2;
	const lowest = Math.max(highest, 0.6 * sky.height);
	return {
		id,
		leftward,
		x: leftward ? sky.width : -ASTRONAUT_WIDTH,
		y: aimed ? aim - ASTRONAUT_HEIGHT / 2 : between(highest, lowest, random),
		vx: (leftward ? -across : across) / duration,
		vy: rise / duration,
		sway,
		swayTime: between(0.7, 1.4, random),
		time: 0,
		held: 0,
		caught: false,
		aimed
	};
}

/** How far up or down it's swayed from its path just now */
function swayOf(flight: Flight) {
	return (flight.sway / 2) * Math.sin((Math.PI * flight.time) / flight.swayTime);
}

/** Where its top left corner is now, in the sky. Held, it hangs still. */
export function positionOf(flight: Flight): { x: number; y: number } {
	return { x: flight.x, y: flight.held > 0 ? flight.y : flight.y + swayOf(flight) };
}

/** Fly on for `dt` seconds; held, wait to be let go, then carry on from there */
export function fly(flight: Flight, dt: number): Flight {
	const time = flight.time + dt;
	if (flight.held > 0) {
		const held = Math.max(0, flight.held - dt);
		// Let go, it sways from wherever it was, without jumping
		const y = held > 0 ? flight.y : flight.y - swayOf({ ...flight, time });
		return { ...flight, time, held, y };
	}
	return { ...flight, time, x: flight.x + flight.vx * dt, y: flight.y + flight.vy * dt };
}

/** Whether it's flown right out of a sky this wide */
export function isGone(flight: Flight, width: number) {
	return flight.leftward ? flight.x <= -ASTRONAUT_WIDTH : flight.x >= width;
}

/** Catch it, to carry it for `seconds`: only once a flight */
export function catchFlight(flight: Flight, seconds: number): Flight {
	return flight.caught ? flight : { ...flight, held: seconds, caught: true };
}

/** While it's held, it goes wherever it's carried: its top left corner to `at` */
export function carryTo(flight: Flight, at: { x: number; y: number }): Flight {
	return flight.held > 0 ? { ...flight, x: at.x, y: at.y } : flight;
}
