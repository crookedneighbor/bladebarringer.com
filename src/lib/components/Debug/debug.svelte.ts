// A menu for trying things out while developing: speeding the page's time up
// or slowing it down, and setting off now what otherwise only happens now and
// then. Outside dev, time runs as usual and nothing's offered.

import { dev } from '$app/env';
import { untrack } from 'svelte';

/** How fast time can run, as a multiple of real time */
export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];

/**
 * Split `dt` seconds of real time into steps of the page's time at `speed`.
 * Sped up, it's several steps no longer than real ones, so nothing moves
 * far enough in one to pass through what it should hit.
 */
export function substeps(dt: number, speed: number): number[] {
	const count = Math.max(1, Math.ceil(speed));
	return Array.from({ length: count }, () => (dt * speed) / count);
}

export type DebugEvent = { name: string; run: () => void };

class Debug {
	/** How fast the page's time runs */
	speed = $state(1);
	/** What can be set off from the menu */
	events = $state<DebugEvent[]>([]);

	/**
	 * Offer `run` in the menu as `name`. Gives back a way to take it away
	 * again, so it can be returned from an effect.
	 */
	on(name: string, run: () => void): () => void {
		if (!dev) {
			return () => {};
		}
		const event = { name, run };
		// Usually called in an effect, which shouldn't rerun when the list changes
		untrack(() => (this.events = [...this.events, event]));
		return () => {
			untrack(() => (this.events = this.events.filter((other) => other !== event)));
		};
	}

	/** How long to really wait, in milliseconds, for `seconds` of the page's time */
	wait(seconds: number) {
		return (seconds * 1000) / this.speed;
	}
}

export const debug = new Debug();
