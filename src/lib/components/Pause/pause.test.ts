import { afterEach, describe, expect, it } from 'vitest';
import { pause } from './pause.svelte';

/** Just enough of a window to watch: its focus and its tab's visibility, which the test changes */
function fakeWindow() {
	const listeners: Record<string, (() => void)[]> = {};
	const on = (type: string, listener: () => void) => {
		(listeners[type] ??= []).push(listener);
	};
	const off = (type: string, listener: () => void) => {
		listeners[type] = (listeners[type] ?? []).filter((other) => other !== listener);
	};
	const state = { focused: true, hidden: false };
	const document = {
		get hidden() {
			return state.hidden;
		},
		hasFocus: () => state.focused,
		addEventListener: on,
		removeEventListener: off
	};
	const window = { document, addEventListener: on, removeEventListener: off };
	const fire = (type: string) => listeners[type]?.forEach((listener) => listener());
	return { window: window as unknown as Window, state, fire, listeners };
}

afterEach(() => {
	pause.byPlayer = false;
	pause.away = false;
});

describe('pause', () => {
	it('pauses and carries on with the pause button', () => {
		expect(pause.paused).toBe(false);
		pause.toggle();
		expect(pause.paused).toBe(true);
		pause.toggle();
		expect(pause.paused).toBe(false);
	});

	it('pauses while the window is out of focus, and carries on when it comes back', () => {
		const { window, state, fire } = fakeWindow();
		const stop = pause.watch(window);
		expect(pause.paused).toBe(false);

		state.focused = false;
		fire('blur');
		expect(pause.paused).toBe(true);

		state.focused = true;
		fire('focus');
		expect(pause.paused).toBe(false);
		stop();
	});

	it('pauses while the tab is hidden', () => {
		const { window, state, fire } = fakeWindow();
		const stop = pause.watch(window);

		state.hidden = true;
		fire('visibilitychange');
		expect(pause.paused).toBe(true);
		stop();
	});

	it('stays paused by the player when the window comes back into focus', () => {
		const { window, state, fire } = fakeWindow();
		const stop = pause.watch(window);
		pause.toggle();

		state.focused = false;
		fire('blur');
		state.focused = true;
		fire('focus');
		expect(pause.paused).toBe(true);
		stop();
	});

	it('stops watching, and no longer counts as away', () => {
		const { window, state, fire, listeners } = fakeWindow();
		const stop = pause.watch(window);
		state.focused = false;
		fire('blur');
		stop();

		expect(pause.paused).toBe(false);
		expect(Object.values(listeners).flat()).toEqual([]);
	});
});
