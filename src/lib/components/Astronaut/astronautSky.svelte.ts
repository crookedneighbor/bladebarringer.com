// The astronaut's sky, shared by the astronaut drawn behind the text and the
// playground in front of it: the playground can see where it is, catch it,
// and draw it over to something, and hears when it's spotted or flies past.

import { prefersReducedMotion } from 'svelte/motion';
import {
	ASTRONAUT_HEIGHT,
	ASTRONAUT_WIDTH,
	carryTo,
	catchFlight,
	fly,
	isGone,
	launch,
	positionOf,
	type Flight
} from './flight';

/** What the playground hears about: the astronaut was clicked, or flew right past */
export type AstronautEvent = { type: 'spotted' } | { type: 'flown'; watched: number };

/** Edges of a box on the screen, in pixels */
export type Box = { left: number; top: number; right: number; bottom: number };

/** How far in from the edges of its picture the astronaut itself is, in pixels */
const INSET = { x: 10, y: 14 };

export class AstronautSky {
	flight = $state<Flight | null>(null);
	/** How many times it's been spotted, to give a little spin each time */
	spins = $state(0);
	/** The sky it flies across, set once it's on the page */
	element: HTMLElement | null = null;
	width = 0;
	height = 0;
	/** How many flights it's made right across this visit */
	watched = 0;
	#count = 0;
	#listeners: ((event: AstronautEvent) => void)[] = [];

	/** Hear what happens to it; gives back a way to stop */
	listen(listener: (event: AstronautEvent) => void) {
		this.#listeners = [...this.#listeners, listener];
		return () => {
			this.#listeners = this.#listeners.filter((other) => other !== listener);
		};
	}

	#tell(event: AstronautEvent) {
		for (const listener of this.#listeners) {
			listener(event);
		}
	}

	/**
	 * Send it across: wandering past, or straight through a height on the
	 * screen. Not at all for anyone who'd rather things didn't move.
	 */
	launch(aim: number | null = null) {
		const sky = this.element?.getBoundingClientRect();
		if (prefersReducedMotion.current || !sky || this.width === 0) {
			return;
		}
		const size = { width: this.width, height: this.height };
		this.flight = launch(this.#count++, size, aim === null ? null : aim - sky.top);
	}

	/** Fly on for `dt` seconds, and see it out once it's gone */
	step(dt: number) {
		if (!this.flight) {
			return;
		}
		this.flight = fly(this.flight, dt);
		if (isGone(this.flight, this.width)) {
			this.flight = null;
			this.watched += 1;
			this.#tell({ type: 'flown', watched: this.watched });
		}
	}

	/** Where the astronaut itself is on the screen, if it's out */
	box(): Box | null {
		const sky = this.element?.getBoundingClientRect();
		if (!this.flight || !sky) {
			return null;
		}
		const { x, y } = positionOf(this.flight);
		const left = sky.left + x + INSET.x;
		const top = sky.top + y + INSET.y;
		return {
			left,
			top,
			right: left + ASTRONAUT_WIDTH - INSET.x * 2,
			bottom: top + ASTRONAUT_HEIGHT - INSET.y * 2
		};
	}

	get isHeld() {
		return (this.flight?.held ?? 0) > 0;
	}

	get canBeCaught() {
		return !!this.flight && !this.flight.caught;
	}

	/** Catch it, to carry it for `seconds`, hanging with its middle top at `at` on the screen */
	catch(seconds: number, at: { x: number; y: number }) {
		if (this.flight) {
			this.flight = catchFlight(this.flight, seconds);
			this.carryTo(at);
		}
	}

	/** Carry it on: its middle top to `at` on the screen */
	carryTo(at: { x: number; y: number }) {
		const sky = this.element?.getBoundingClientRect();
		if (this.flight && sky) {
			this.flight = carryTo(this.flight, {
				x: at.x - sky.left - ASTRONAUT_WIDTH / 2,
				y: at.y - sky.top
			});
		}
	}

	/** A click at a point on the screen: on the astronaut, it's been spotted. Says whether it was. */
	click(x: number, y: number) {
		const box = this.box();
		if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) {
			return false;
		}
		this.spins += 1;
		this.#tell({ type: 'spotted' });
		return true;
	}
}
