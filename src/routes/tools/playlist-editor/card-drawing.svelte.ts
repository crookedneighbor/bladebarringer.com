// A share image drawn live in an editor, as what's on it changes, ready to be
// saved once the drawing catches up.

export class CardDrawing {
	/** Where the latest drawing is shown, bound by the page */
	canvas: HTMLCanvasElement | undefined = undefined;
	error = $state('');
	#drawing: Promise<unknown> = Promise.resolve();
	#drawnKey: string | undefined;

	/**
	 * Draws the picture with this key. Each drawing is made apart and only the
	 * latest is shown, so one that finishes late can't cover a newer one.
	 */
	draw(key: string, render: () => Promise<HTMLCanvasElement>) {
		const latest = (this.#drawing = render().then(
			(picture) => {
				if (this.#drawing !== latest || !this.canvas) {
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
					this.error = `Couldn't draw the share image: ${error.message}`;
				}
			}
		));
	}

	/** The picture with this key as a PNG data URL, once it's drawn, or undefined if it couldn't be */
	async current(key: string) {
		while (this.#drawnKey !== key) {
			const waitingFor = this.#drawing;
			await waitingFor;
			if (waitingFor === this.#drawing && this.#drawnKey !== key) {
				return undefined;
			}
		}
		return { key, url: this.canvas!.toDataURL('image/png') };
	}
}
