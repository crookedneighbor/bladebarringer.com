<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { FRAME_SIZE, createUno, frameFor, step, type UnoState } from './uno';

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;
	// The sheet is 9 frames wide and 5 rows tall
	const SHEET_WIDTH = 9 * SIZE;
	const SHEET_HEIGHT = 5 * SIZE;

	let width = $state(0);
	let uno = $state<UnoState | null>(null);
	let maxX = $derived(Math.max(0, width - SIZE));
	let ready = $derived(width > 0);
	let frame = $derived(uno && frameFor(uno));
	// Snap to the 2× pixel grid so the sprite never lands between pixels
	let x = $derived(uno ? Math.round(uno.x / SCALE) * SCALE : 0);

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() => uno ?? createUno(maxX));

		if (prefersReducedMotion.current) {
			// Stay put and hold still
			uno = { ...start, mode: 'idle', elapsed: 0 };
			return;
		}

		uno = start;
		let last = performance.now();
		let id = requestAnimationFrame(function tick(now) {
			// Cap the step so returning to a background tab doesn't teleport it
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (uno) {
				uno = step(uno, dt, maxX);
			}
			id = requestAnimationFrame(tick);
		});

		return () => cancelAnimationFrame(id);
	});
</script>

<!-- Sits one sprite pixel low so Uno's bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	aria-hidden="true"
	data-testid="uno-track"
>
	{#if uno && frame}
		<div
			class="uno"
			data-testid="uno"
			data-mode={uno.mode}
			style:width="{SIZE}px"
			style:height="{SIZE}px"
			style:background-size="{SHEET_WIDTH}px {SHEET_HEIGHT}px"
			style:background-position="{-frame.column * SIZE}px {-frame.row * SIZE}px"
			style:transform="translateX({x}px) scaleX({frame.mirror ? -1 : 1})"
		></div>
	{/if}
</div>

<style>
	.track {
		position: absolute;
		inset-inline: 0;
		pointer-events: none;
	}

	.uno {
		background-image: url('/uno.png');
		background-repeat: no-repeat;
		image-rendering: pixelated;
	}
</style>
