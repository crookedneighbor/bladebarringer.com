<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';

	/** How long to wait between flights, in seconds */
	const WAIT = { min: 15, max: 35 };
	/** How long a flight across the window takes, in seconds */
	const FLIGHT = { min: 3.5, max: 5 };

	type Flight = {
		id: number;
		/** How far down the heading it flies, as a fraction of its height */
		top: number;
		/** Flying right to left, so facing left */
		leftward: boolean;
		duration: number;
		/** How far up or down it ends from where it started, in pixels */
		rise: number;
		/** How far it sways up and down along the way, in pixels, and how long each sway takes */
		sway: number;
		swayTime: number;
	};

	let flight = $state<Flight | null>(null);
	let count = 0;

	const between = (range: { min: number; max: number }) =>
		range.min + Math.random() * (range.max - range.min);

	function launch() {
		flight = {
			id: count++,
			top: Math.random() * 0.6,
			leftward: Math.random() < 0.5,
			duration: between(FLIGHT),
			rise: between({ min: -80, max: 60 }),
			sway: between({ min: 25, max: 60 }),
			swayTime: between({ min: 0.7, max: 1.4 })
		};
	}

	// Now and then, an astronaut zooms past in the background. Not at all for
	// anyone who'd rather things didn't move.
	$effect(() => {
		if (prefersReducedMotion.current || flight) {
			return;
		}
		const timer = setTimeout(launch, between(WAIT) * 1000);
		return () => clearTimeout(timer);
	});
</script>

<!-- Behind the text, across the whole window, and nothing to interact with -->
<div class="sky" aria-hidden="true">
	{#if flight && !prefersReducedMotion.current}
		{#key flight.id}
			<div
				class="flight"
				class:leftward={flight.leftward}
				style:top="{flight.top * 100}%"
				style:animation-duration="{flight.duration}s"
				style:--rise="{flight.rise}px"
				style:--sway="{flight.sway}px"
				style:--sway-time="{flight.swayTime}s"
				onanimationend={(event) => {
					if (event.animationName.endsWith('across')) {
						flight = null;
					}
				}}
				data-testid="astronaut"
			>
				<div class="drift">
					<div class="astronaut"></div>
				</div>
			</div>
		{/key}
	{/if}
</div>

<style>
	.sky {
		position: absolute;
		inset-block: 0;
		z-index: -1;
		/* Break out of the centered content column to cross the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
		overflow: hidden;
		pointer-events: none;
	}

	.flight {
		position: absolute;
		left: 0;
		animation-name: across;
		animation-timing-function: linear;
		animation-fill-mode: both;
	}

	.leftward {
		animation-name: back-across;
	}

	/* 7 frames of 132×219, kicking along, at half size: on a high-density screen
	   that's one pixel of the art to one of the screen. Shrunk, crisp pixels would
	   drop lines, so it's smoothed instead. */
	.astronaut {
		width: 66px;
		height: 109.5px;
		background: url('/astronaut.png') 0 0 / 462px 109.5px no-repeat;
		animation:
			kick 0.7s steps(7) infinite,
			bob 2.4s ease-in-out infinite alternate;
	}

	/* Swaying up and down as it goes, so it doesn't fly in a straight line */
	.drift {
		animation: sway var(--sway-time) ease-in-out infinite alternate;
	}

	.leftward .astronaut {
		scale: -1 1;
	}

	@keyframes across {
		from {
			translate: -70px 0;
		}
		to {
			translate: 100vw var(--rise);
		}
	}

	@keyframes back-across {
		from {
			translate: 100vw 0;
		}
		to {
			translate: -70px var(--rise);
		}
	}

	@keyframes sway {
		from {
			translate: 0 calc(var(--sway) / -2);
		}
		to {
			translate: 0 calc(var(--sway) / 2);
		}
	}

	@keyframes kick {
		to {
			background-position-x: -462px;
		}
	}

	@keyframes bob {
		from {
			transform: translateY(-4px) rotate(-4deg);
		}
		to {
			transform: translateY(4px) rotate(4deg);
		}
	}
</style>
