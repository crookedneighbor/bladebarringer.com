<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FRAME_SIZE,
		control,
		controlKeyFor,
		createCharacter,
		frameFor,
		releaseControl,
		shapeFor,
		step,
		type CharacterSprite,
		type CharacterState,
		type HeldKeys,
		type Ledge,
		type Shape
	} from './character';
	import { measureLedges } from './ledges';

	let { character }: { character: CharacterSprite } = $props();

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;

	let width = $state(0);
	let current = $state<CharacterState | null>(null);
	let controlled = $state(false);
	let button = $state<HTMLButtonElement>();
	let track = $state<HTMLElement>();
	// Link underlines to land on. Read every animation frame, so not reactive.
	let ledges: Ledge[] = [];
	// Read every animation frame, so it doesn't need to be reactive
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const hintID = $props.id();

	// The down key sleeps, or drops through an underline for characters who don't sleep
	let sleepHint = $derived(
		character.sleep ? ', hold ↓ or S to sleep' : ', ↓ or S to drop through an underline'
	);
	let sleepDescription = $derived(
		character.sleep
			? ', hold the down arrow or S to sleep'
			: ', the down arrow or S to drop through an underline'
	);

	let maxX = $derived(Math.max(0, width - SIZE));
	let ready = $derived(width > 0);
	// With reduced motion they only move while someone is controlling them
	let animate = $derived(controlled || !prefersReducedMotion.current);
	let frame = $derived(current && frameFor(current, character));
	// Snap to the 2× pixel grid so the sprite never lands between pixels
	let x = $derived(current ? Math.round(current.x / SCALE) * SCALE : 0);
	let y = $derived(current ? Math.round(current.y / SCALE) * SCALE : 0);
	// Taking off, they're one sprite pixel taller and one narrower on each side;
	// landing, the opposite. Whole sprite pixels keep them on the pixel grid.
	const SHAPE_SCALES: Record<Shape, { x: number; y: number }> = {
		normal: { x: 1, y: 1 },
		stretch: { x: (FRAME_SIZE - 2) / FRAME_SIZE, y: (FRAME_SIZE + 1) / FRAME_SIZE },
		squash: { x: (FRAME_SIZE + 2) / FRAME_SIZE, y: (FRAME_SIZE - 1) / FRAME_SIZE }
	};
	let shape = $derived(SHAPE_SCALES[current ? shapeFor(current) : 'normal']);
	let scaleX = $derived(shape.x);
	let scaleY = $derived(shape.y);

	function remeasureLedges() {
		if (track) {
			// Unlike the grass, the sprite stands right on top of an underline
			ledges = measureLedges(track, SIZE, 0);
		}
	}

	// Re-measure whenever the strip changes size (the sentence reflows with it)
	// and once web fonts have loaded and moved the text
	$effect(() => {
		if (width > 0) {
			remeasureLedges();
		}
	});
	$effect(() => {
		let cancelled = false;
		document.fonts?.ready.then(() => {
			if (!cancelled) {
				remeasureLedges();
			}
		});
		return () => {
			cancelled = true;
		};
	});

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
		if (current) {
			current = releaseControl(current);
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
		// Clicking anything else, including another character, lets go
		if (button && event.target instanceof Node && button.contains(event.target)) {
			return;
		}
		letGo();
	}

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() => current ?? createCharacter(maxX));

		if (!animate) {
			// Stay put and hold still
			current = { ...start, mode: 'idle', elapsed: 0 };
			return;
		}

		current = start;
		let last = performance.now();
		let id = requestAnimationFrame(function tick(now) {
			// Cap the step so returning to a background tab doesn't teleport them
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (current) {
				current = controlled
					? control(current, character, held, dt, maxX, ledges)
					: step(current, character, dt, maxX, Math.random, ledges);
				held.jump = false;
			}
			id = requestAnimationFrame(tick);
		});

		return () => cancelAnimationFrame(id);
	});
</script>

<svelte:window
	{onkeydown}
	{onkeyup}
	{onpointerdown}
	onblur={releaseKeys}
	onresize={remeasureLedges}
/>

<!-- Sits one sprite pixel low so the character's bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	bind:this={track}
	data-testid="character-track"
>
	{#if current && frame}
		<button
			bind:this={button}
			type="button"
			class="character"
			data-testid="character"
			data-name={character.name}
			data-mode={current.mode}
			aria-pressed={controlled}
			aria-label={character.name}
			aria-describedby={hintID}
			title={controlled
				? undefined
				: `Click to control ${character.name}: ← → or A D to walk, ↑ or W to jump${sleepHint}`}
			onclick={takeControl}
			style:width="{SIZE}px"
			style:height="{SIZE}px"
			style:transform="translate({x}px, {-y}px)"
		>
			<span
				class="sprite"
				style:background-image="url('{character.src}')"
				style:background-size="{character.columns * SIZE}px {character.rows * SIZE}px"
				style:background-position="{-frame.column * SIZE}px {-frame.row * SIZE}px"
				style:transform="scale({frame.mirror ? -scaleX : scaleX}, {scaleY})"
			></span>
		</button>
		<span id={hintID} class="sr-only">
			Press to control {character.name}. Then use the left and right arrows or A and D to walk, and
			the up arrow or W to jump{sleepDescription}. Press Escape to let go.
		</span>
	{/if}
</div>

<style>
	.track {
		position: absolute;
		inset-inline: 0;
		pointer-events: none;
	}

	.character {
		display: block;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		pointer-events: auto;
	}

	.character:focus-visible {
		outline: 2px solid var(--color-dream-mint);
		outline-offset: 4px;
	}

	/* Once they're being controlled, the outline just gets in the way */
	.character[aria-pressed='true']:focus-visible {
		outline: none;
	}

	.sprite {
		display: block;
		width: 100%;
		height: 100%;
		background-repeat: no-repeat;
		image-rendering: pixelated;
		/* Squash down into the grass, not toward the middle */
		transform-origin: bottom center;
	}
</style>
