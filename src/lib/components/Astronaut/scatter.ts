// Letters the astronaut crashes into hard enough fly apart, spinning, and
// later float back home. Which ones go, and where to, kept free of the DOM.

import { DRIFT_SPEED, type Box, type Hit } from './drift';

/** How fast she has to be going for a crash to scatter the letters, in pixels per second */
export const SCATTER_SPEED = 600;

/** How far from where she hits the letters scatter, in pixels: further the faster she's going */
const SCATTER_REACH = { least: 40, perSpeed: 0.05 };
/** How far a letter flies, for each pixel per second she was going */
const FLIGHT_PER_SPEED = 0.25;
/** How far the letters stay inside the edges of the sky, in pixels */
const MARGIN = 8;

/** Where a scattered letter flies to, from home, in pixels, and how far it turns on the way, in degrees */
export type Scattered = { index: number; dx: number; dy: number; turn: number };

type Sky = { width: number; height: number };

/** Whether a hit was hard enough to scatter the letters */
export function scatters(hit: Hit) {
	return hit.strength * DRIFT_SPEED >= SCATTER_SPEED;
}

const middleOf = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

/**
 * The letters a hard hit scatters, from those that can be (by their place in
 * `boxes`): the one hit and those near it, each flying away from where she
 * hit, mostly the way she was going, further the nearer it was, and the
 * faster she was going. They're thrown off to the side as well, so letters
 * hit along a line don't land on the rest of it. They all stay inside the sky.
 */
export function scatter(
	hit: Hit,
	boxes: Box[],
	scatterable: number[],
	sky: Sky,
	random: () => number = Math.random
): Scattered[] {
	const speed = hit.strength * DRIFT_SPEED;
	if (speed < SCATTER_SPEED || !boxes[hit.index]) {
		return [];
	}
	const impact = middleOf(boxes[hit.index]);
	const reach = SCATTER_REACH.least + speed * SCATTER_REACH.perSpeed;

	return scatterable.flatMap((index) => {
		const box = boxes[index];
		const middle = middleOf(box);
		const distance = Math.hypot(middle.x - impact.x, middle.y - impact.y);
		if (distance > reach) {
			return [];
		}
		// Off to one side of the way she was going: whichever side of where she
		// hit the letter's on, or either, for one right in line with it
		const across = hit.dx !== 0;
		const offset = across ? middle.y - impact.y : middle.x - impact.x;
		let side = Math.sign(offset);
		if (Math.abs(offset) < 1) {
			side = random() < 0.5 ? -1 : 1;
		}
		const aside = side * reach * (0.6 + random() * 0.6);
		// Away from where she hit, on the way she was going, and off to the side
		const outX = middle.x - impact.x + hit.dx * reach * 0.6 + (across ? 0 : aside);
		const outY = middle.y - impact.y + hit.dy * reach * 0.6 + (across ? aside : 0);
		const out = Math.hypot(outX, outY) || 1;
		// Nearer letters fly further, and none quite the same as another
		const flight =
			speed * FLIGHT_PER_SPEED * (1 - (distance / reach) * 0.5) * (0.7 + random() * 0.6);
		const dx = clamp((outX / out) * flight, MARGIN - box.x, sky.width - MARGIN - box.x - box.width);
		const dy = clamp(
			(outY / out) * flight,
			MARGIN - box.y,
			sky.height - MARGIN - box.y - box.height
		);
		const turn = (random() < 0.5 ? -1 : 1) * (180 + random() * 360);
		return [{ index, dx, dy, turn }];
	});
}

function clamp(value: number, least: number, most: number) {
	return Math.max(least, Math.min(most, value));
}
