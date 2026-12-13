<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { debug, substeps } from '#lib/components/Debug/debug.svelte.js';
	import { pause } from '#lib/components/Pause/pause.svelte.js';
	import type { AstronautSky } from './astronautSky.svelte';
	import { positionOf } from './flight';

	let { sky }: { sky: AstronautSky } = $props();

	/** How long to wait between flights, in seconds */
	const WAIT = { min: 45, max: 100 };

	let flying = $derived(sky.flight !== null);
	/** How far the top of the page is above where the sky would start, the top of the text */
	let above = $state(0);

	/** Reach the sky up to the top of the page, so there's room to fly above the text */
	function measureAbove() {
		const parent = sky.element?.parentElement;
		above = parent ? parent.getBoundingClientRect().top + window.scrollY : 0;
	}

	$effect(measureAbove);
	let position = $derived(sky.flight && positionOf(sky.flight));

	// Now and then, an astronaut zooms past in the background. Not at all for
	// anyone who'd rather things didn't move, or while the page is paused: the
	// wait starts over once it carries on.
	$effect(() => {
		if (prefersReducedMotion.current || flying || pause.paused) {
			return;
		}
		const wait = WAIT.min + Math.random() * (WAIT.max - WAIT.min);
		const timer = setTimeout(() => sky.launch(), debug.wait(wait));
		return () => clearTimeout(timer);
	});

	$effect(() => debug.on('Send grandma flying', () => sky.launch()));

	/**
	 * It lets clicks through to the text it's flying over, so see whether they
	 * were on it. One on a character is for the character. Clicking it
	 * shouldn't also follow a link it's flying over.
	 */
	function spot(event: PointerEvent) {
		if (event.target instanceof Element && event.target.closest('button')) {
			return;
		}
		if (!sky.click(event.clientX, event.clientY)) {
			return;
		}
		const stop = (click: MouseEvent) => click.preventDefault();
		window.addEventListener('click', stop, { capture: true, once: true });
		// In case no click follows, say the pointer was dragged away
		setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 1000);
	}

	// Flying along, a frame at a time
	$effect(() => {
		if (!flying) {
			return;
		}
		let last = performance.now();
		let id = requestAnimationFrame(function frame(now) {
			// Cap the step so returning to a background tab doesn't teleport it
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			// Paused, it holds still in mid-flight
			if (!pause.paused) {
				for (const step of substeps(dt, debug.speed)) {
					sky.step(step);
				}
			}
			id = requestAnimationFrame(frame);
		});
		return () => cancelAnimationFrame(id);
	});
</script>

<svelte:window onpointerdown={spot} onresize={measureAbove} />

<!-- In front of the text, across the whole window. Positioned but not raised, it's painted over
     the text (which isn't positioned) and under the characters and the cloud, which come later. -->
<div
	class="sky"
	aria-hidden="true"
	bind:this={sky.element}
	bind:clientWidth={sky.width}
	bind:clientHeight={sky.height}
	style:top="{-above}px"
>
	{#if sky.flight && position}
		<div
			class="flight"
			class:leftward={sky.flight.leftward}
			style:translate="{position.x}px {position.y}px"
			data-testid="astronaut"
		>
			{#key sky.spins}
				<div class="spin" class:spinning={sky.spins > 0}>
					<div class="astronaut"></div>
				</div>
			{/key}
		</div>
	{/if}
</div>

<style>
	.sky {
		position: absolute;
		inset-block: 0;
		/* Break out of the centered content column to cross the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
		overflow: hidden;
		pointer-events: none;
	}

	.flight {
		position: absolute;
		top: 0;
		left: 0;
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

	.leftward .astronaut {
		scale: -1 1;
	}

	/* Spotted, it does a little somersault */
	.spinning {
		animation: spin 0.6s ease-in-out;
	}

	.leftward .spinning {
		animation-direction: reverse;
	}

	@keyframes spin {
		to {
			rotate: 360deg;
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
