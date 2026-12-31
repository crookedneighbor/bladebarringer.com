// A share image or cover drawn live in an editor, as what's on it changes, ready
// to be saved once the drawing catches up.

/** How long to wait for another change before drawing, in milliseconds */
const PAUSE = 60;

export class CardDrawing {
	/** Where the latest drawing is shown, bound by the page */
	canvas = $state.raw<HTMLCanvasElement>();
	error = $state('');
	#drawing: Promise<unknown> = Promise.resolve();
	#drawnKey: string | undefined;
	#what: string;

	constructor(what = 'share image') {
		this.#what = what;
	}

	/**
	 * Draws the picture with this key. Each drawing is made apart and only the
	 * latest is shown, so one that finishes late can't cover a newer one. One
	 * that's replaced right away, as a slider moves, is never started.
	 */
	draw(key: string, render: () => Promise<HTMLCanvasElement>) {
		const pause = new Promise((done) => setTimeout(done, PAUSE));
		const start = () => (this.#drawing === latest ? render() : undefined);
		const latest: Promise<unknown> = (this.#drawing = pause.then(start).then(
			(picture) => {
				if (!picture || this.#drawing !== latest || !this.canvas) {
					return;
				}
				this.canvas.width = picture.width;
				this.canvas.height = picture.height;
				this.canvas.getContext('2d')?.drawImage(picture, 0, 0);
				this.#drawnKey = key;
				this.error = '';
			},
			(error: Error) => {
				if (this.#drawing === latest) {
					this.error = `Couldn't draw the ${this.#what}: ${error.message}`;
				}
			}
		));
	}

	/** The picture with this key as a data URL (a PNG, unless it's to be a JPEG), once it's drawn, or undefined if it couldn't be */
	async current(key: string, type: 'image/png' | 'image/jpeg' = 'image/png') {
		while (this.#drawnKey !== key) {
			const waitingFor = this.#drawing;
			await waitingFor;
			if (waitingFor === this.#drawing && this.#drawnKey !== key) {
				return undefined;
			}
		}
		return { key, url: this.canvas!.toDataURL(type, 0.92) };
	}
}
