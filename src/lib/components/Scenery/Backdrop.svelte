<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { debug } from '#lib/components/Debug/debug.svelte.js';

	/** How long to wait between moonrises, in seconds */
	const MOON_GAP = { least: 45, most: 120 };
	/** How long the moon takes to rise from behind the mountains up out of the sky, in seconds */
	const MOON_RISE_TIME = 45;

	let height = $state(0);
	/** Counts moonrises, so each one starts its rise afresh */
	let moonrise = $state(0);
	let rising = $state(false);

	// Now and then the moon rises from behind the mountains. Not with reduced motion.
	$effect(() => {
		if (rising || prefersReducedMotion.current) {
			return;
		}
		const wait = MOON_GAP.least + Math.random() * (MOON_GAP.most - MOON_GAP.least);
		const timer = setTimeout(raiseMoon, debug.wait(wait));
		return () => clearTimeout(timer);
	});

	/** Start the moon rising, afresh if it's already up */
	function raiseMoon() {
		moonrise += 1;
		rising = true;
	}

	$effect(() => debug.on('Raise the moon', raiseMoon));
</script>

<!-- Far behind everything: two ranges of mountains, across the whole window, and now and then
     the moon rising from behind them, with Moog at home on it -->
<div class="backdrop" aria-hidden="true" data-testid="backdrop" bind:clientHeight={height}>
	{#if rising}
		{#key moonrise}
			<div
				class="moon"
				data-testid="moon"
				style:--rise="{height}px"
				style:animation-duration="{MOON_RISE_TIME}s"
				onanimationend={(event) => {
					// Only the moon's own rise, not Moog's idling
					if (event.target === event.currentTarget) {
						rising = false;
					}
				}}
			>
				<img src="/moon.png" alt="" width="300" height="378" />
				<!-- Moog, standing by the front door -->
				<span class="moog">
					<span class="ear"></span>
					<span class="ear right"></span>
				</span>
			</div>
		{/key}
	{/if}
	<div class="mountains far"></div>
	<div class="mountains"></div>
</div>

<style>
	.backdrop {
		position: absolute;
		inset-block: 0;
		z-index: -1;
		/* Break out of the centered content column to cross the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
		overflow: hidden;
		pointer-events: none;
	}

	/* Starts hidden behind the mountains on the right, its top at their feet, then
	   drifts slowly up and a little left, fading out before it reaches the top.
	   See-through, so it reads as far off and not something to play with. */
	.moon {
		position: absolute;
		right: 12%;
		bottom: calc(var(--spacing) * 8 - 378px);
		width: 300px;
		height: 378px;
		animation-name: moonrise;
		animation-timing-function: linear;
		animation-fill-mode: forwards;
	}

	.moon img {
		display: block;
		max-width: none;
	}

	@keyframes moonrise {
		from {
			translate: 0 0;
			opacity: 0.55;
		}
		75% {
			opacity: 0.55;
		}
		to {
			translate: -80px calc(-1 * var(--rise));
			opacity: 0;
		}
	}

	/* Moog, stepping through its five idle frames */
	.moog {
		position: absolute;
		left: 92px;
		top: 40px;
		width: 64px;
		height: 64px;
		background: url('/moog.png') 0 0 / 448px 64px no-repeat;
		image-rendering: pixelated;
		animation: moog-idle 3.33s steps(5) infinite;
	}

	@keyframes moog-idle {
		to {
			background-position-x: -320px;
		}
	}

	/* Its ears, standing up on its head, from their own sheet of 24×21 frames.
	   Each one's foot sits on its head, and goes down and back up with it as it
	   idles. */
	.ear {
		position: absolute;
		top: -6px;
		left: 13px;
		width: 24px;
		height: 21px;
		background: url('/moog-ears.png') 0 0 / 192px 21px no-repeat;
		image-rendering: pixelated;
		animation: moog-ears 3.33s infinite;
	}

	.ear.right {
		left: 27px;
		background-position-x: -24px;
	}

	/* How far down its head is in each idle frame */
	@keyframes moog-ears {
		0% {
			translate: 0 0;
			animation-timing-function: step-end;
		}
		20% {
			translate: 0 1px;
			animation-timing-function: step-end;
		}
		40% {
			translate: 0 2px;
			animation-timing-function: step-end;
		}
		60%,
		100% {
			translate: 0 0;
		}
	}

	/* A 640×64 strip of mountains, repeated across at their own size like the
	   cyclops, below the text. Their feet are sunk behind the grass. */
	.mountains {
		position: absolute;
		inset-inline: 0;
		bottom: calc(var(--spacing) * 8 - 6px);
		height: 64px;
		background: url('/mountains.png') center bottom / 640px 64px repeat-x;
		image-rendering: pixelated;
	}

	/* A farther range behind it: the same strip mirrored and faded to look distant,
	   lifted so its peaks rise between the nearer ones, and shifted so they don't
	   line up */
	.far {
		bottom: calc(var(--spacing) * 8 + 18px);
		background-image: url('/mountains-far.png');
		background-position: calc(50% + 170px) bottom;
	}
</style>
