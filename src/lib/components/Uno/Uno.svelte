<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FRAME_SIZE,
		control,
		controlKeyFor,
		createUno,
		frameFor,
		releaseControl,
		shapeFor,
		step,
		type HeldKeys,
		type Shape,
		type UnoState
	} from './uno';

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;
	// The sheet is 9 frames wide and 5 rows tall
	const SHEET_WIDTH = 9 * SIZE;
	const SHEET_HEIGHT = 5 * SIZE;

	let width = $state(0);
	let uno = $state<UnoState | null>(null);
	let controlled = $state(false);
	let button = $state<HTMLButtonElement>();
	// Read every animation frame, so it doesn't need to be reactive
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const hintID = $props.id();

	let maxX = $derived(Math.max(0, width - SIZE));
	let ready = $derived(width > 0);
	// With reduced motion he only moves while someone is controlling him
	let animate = $derived(controlled || !prefersReducedMotion.current);
	let frame = $derived(uno && frameFor(uno));
	// Snap to the 2× pixel grid so the sprite never lands between pixels
	let x = $derived(uno ? Math.round(uno.x / SCALE) * SCALE : 0);
	let y = $derived(uno ? Math.round(uno.y / SCALE) * SCALE : 0);
	// Taking off, he's one sprite pixel taller and one narrower on each side;
	// landing, the opposite. Whole sprite pixels keep him on the pixel grid.
	const SHAPE_SCALES: Record<Shape, { x: number; y: number }> = {
		normal: { x: 1, y: 1 },
		stretch: { x: (FRAME_SIZE - 2) / FRAME_SIZE, y: (FRAME_SIZE + 1) / FRAME_SIZE },
		squash: { x: (FRAME_SIZE + 2) / FRAME_SIZE, y: (FRAME_SIZE - 1) / FRAME_SIZE }
	};
	let shape = $derived(SHAPE_SCALES[uno ? shapeFor(uno) : 'normal']);
	let scaleX = $derived(shape.x);
	let scaleY = $derived(shape.y);

	function releaseKeys() {
		held.left = false;
		held.right = false;
		held.sleep = false;
		held.jump = false;
	}

	function takeControl() {
		controlled = true;
	}

	function letGo() {
		if (!controlled) {
			return;
		}
		controlled = false;
		releaseKeys();
		if (uno) {
			uno = releaseControl(uno);
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (!controlled || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		if (event.key === 'Escape') {
			letGo();
			button?.blur();
			return;
		}
		const key = controlKeyFor(event.key);
		if (key) {
			// Arrow keys would otherwise scroll the page
			event.preventDefault();
			// A jump happens once per press, so ignore the repeats from holding the key
			if (key !== 'jump' || !event.repeat) {
				held[key] = true;
			}
		}
	}

	function onkeyup(event: KeyboardEvent) {
		const key = controlKeyFor(event.key);
		// A jump is cleared once it's used, so a quick tap still counts
		if (key && key !== 'jump') {
			held[key] = false;
		}
	}

	function onpointerdown(event: PointerEvent) {
		if (button && event.target instanceof Node && button.contains(event.target)) {
			return;
		}
		letGo();
	}

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() => uno ?? createUno(maxX));

		if (!animate) {
			// Stay put and hold still
			uno = { ...start, mode: 'idle', elapsed: 0 };
			return;
		}

		uno = start;
		let last = performance.now();
		let id = requestAnimationFrame(function tick(now) {
			// Cap the step so returning to a background tab doesn't teleport him
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (uno) {
				uno = controlled ? control(uno, held, dt, maxX) : step(uno, dt, maxX);
				held.jump = false;
			}
			id = requestAnimationFrame(tick);
		});

		return () => cancelAnimationFrame(id);
	});
</script>

<svelte:window {onkeydown} {onkeyup} {onpointerdown} onblur={releaseKeys} />

<!-- Sits one sprite pixel low so Uno's bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	data-testid="uno-track"
>
	{#if uno && frame}
		<button
			bind:this={button}
			type="button"
			class="uno"
			data-testid="uno"
			data-mode={uno.mode}
			aria-pressed={controlled}
			aria-label="Uno"
			aria-describedby={hintID}
			title={controlled
				? undefined
				: 'Click to control Uno: ← → or A D to walk, ↑ or W to jump, hold ↓ or S to sleep'}
			onclick={takeControl}
			style:width="{SIZE}px"
			style:height="{SIZE}px"
			style:transform="translate({x}px, {-y}px)"
		>
			<span
				class="sprite"
				style:background-size="{SHEET_WIDTH}px {SHEET_HEIGHT}px"
				style:background-position="{-frame.column * SIZE}px {-frame.row * SIZE}px"
				style:transform="scale({frame.mirror ? -scaleX : scaleX}, {scaleY})"
			></span>
		</button>
		<span id={hintID} class="sr-only">
			Press to control Uno. Then use the left and right arrows or A and D to walk, the up arrow or W
			to jump, hold the down arrow or S to sleep, and press Escape to let go.
		</span>
	{/if}
</div>

<style>
	.track {
		position: absolute;
		inset-inline: 0;
		pointer-events: none;
	}

	.uno {
		display: block;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		pointer-events: auto;
	}

	.uno:focus-visible {
		outline: 2px solid var(--color-dream-mint);
		outline-offset: 4px;
	}

	/* Once he's being controlled, the outline just gets in the way */
	.uno[aria-pressed='true']:focus-visible {
		outline: none;
	}

	.sprite {
		display: block;
		width: 100%;
		height: 100%;
		background-image: url('/uno.png');
		background-repeat: no-repeat;
		image-rendering: pixelated;
		/* Squash down into the grass, not toward the middle */
		transform-origin: bottom center;
	}
</style>
