// Whether the page's moving parts (the characters, the cloud, the astronaut,
// the moon) are paused: by the player, with the pause button, or because the
// page isn't in front of them, its window unfocused or its tab hidden.

class Pause {
	/** Paused with the pause button */
	byPlayer = $state(false);
	/** Paused because the page's window isn't focused, or its tab is hidden */
	away = $state(false);

	/** Whether anything should be moving */
	get paused() {
		return this.byPlayer || this.away;
	}

	toggle() {
		this.byPlayer = !this.byPlayer;
	}

	/**
	 * Keep `away` up to date with the window's focus and the tab's
	 * visibility. Gives back a way to stop, so it can be returned from an effect.
	 */
	watch(window: Window): () => void {
		const { document } = window;
		const update = () => {
			this.away = document.hidden || !document.hasFocus();
		};
		update();
		window.addEventListener('focus', update);
		window.addEventListener('blur', update);
		document.addEventListener('visibilitychange', update);
		return () => {
			window.removeEventListener('focus', update);
			window.removeEventListener('blur', update);
			document.removeEventListener('visibilitychange', update);
			this.away = false;
		};
	}
}

export const pause = new Pause();
