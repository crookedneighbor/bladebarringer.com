<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FRAME_SIZE,
		WALK_SPEED,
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
	import {
		BUBBLE_COLUMNS,
		CHAT_COOLDOWN,
		currentLine,
		endChat,
		advanceConversation,
		chatBounds,
		chatSpots,
		gather,
		findChatPartners,
		isFinished,
		startConversation,
		type Conversation
	} from './conversation';
	import { measureLedges } from './ledges';

	let { characters }: { characters: CharacterSprite[] } = $props();

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;
	const BUBBLE_COUNT = Object.keys(BUBBLE_COLUMNS).length;

	let width = $state(0);
	let actors = $state<CharacterState[]>([]);
	// Which character the user is steering, if any
	let controlled = $state<number | null>(null);
	let conversation = $state<Conversation | null>(null);
	let buttons = $state<HTMLButtonElement[]>([]);
	let track = $state<HTMLElement>();
	// Link underlines to land on. Read every animation frame, so not reactive.
	let ledges: Ledge[] = [];
	// Read every animation frame, so it doesn't need to be reactive
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	// Seconds until anyone can chat again
	let cooldown = 0;
	const hintID = $props.id();

	let maxX = $derived(Math.max(0, width - SIZE));
	let ready = $derived(width > 0);
	let reducedMotion = $derived(prefersReducedMotion.current);
	// With reduced motion they only move while someone is controlling them
	let animate = $derived(controlled !== null || !reducedMotion);
	let line = $derived(conversation ? currentLine(conversation) : undefined);

	// Taking off, they're one sprite pixel taller and one narrower on each side;
	// landing, the opposite. Whole sprite pixels keep them on the pixel grid.
	const SHAPE_SCALES: Record<Shape, { x: number; y: number }> = {
		normal: { x: 1, y: 1 },
		stretch: { x: (FRAME_SIZE - 2) / FRAME_SIZE, y: (FRAME_SIZE + 1) / FRAME_SIZE },
		squash: { x: (FRAME_SIZE + 2) / FRAME_SIZE, y: (FRAME_SIZE - 1) / FRAME_SIZE }
	};

	// Snap to the 2× pixel grid so the sprite never lands between pixels
	function snap(value: number) {
		return Math.round(value / SCALE) * SCALE;
	}

	// The down key sleeps, or drops through an underline for characters who don't sleep
	function downHint(character: CharacterSprite) {
		return character.sleep ? ', hold ↓ or S to sleep' : ', ↓ or S to drop through an underline';
	}

	function downDescription(character: CharacterSprite) {
		return character.sleep
			? ', hold the down arrow or S to sleep'
			: ', the down arrow or S to drop through an underline';
	}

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

	/** Send everyone in the chat back to wandering, and give it a rest before the next one */
	function stopChatting() {
		if (!conversation) {
			return;
		}
		for (const index of conversation.between) {
			if (index !== controlled) {
				actors[index] = endChat(actors[index]);
			}
		}
		conversation = null;
		cooldown = CHAT_COOLDOWN;
	}

	function takeControl(index: number) {
		if (controlled === index) {
			return;
		}
		letGo();
		controlled = index;
		// Being steered away interrupts the chat
		if (conversation?.between.includes(index)) {
			stopChatting();
		}
	}

	function letGo() {
		if (controlled === null) {
			return;
		}
		const index = controlled;
		controlled = null;
		releaseKeys();
		if (actors[index]) {
			actors[index] = releaseControl(actors[index]);
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (controlled === null || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		if (event.key === 'Escape') {
			const button = buttons[controlled];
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
		// Clicking a character takes control of them (in their click handler);
		// clicking anything else lets go
		const target = event.target;
		if (target instanceof Node && buttons.some((button) => button?.contains(target))) {
			return;
		}
		letGo();
	}

	function tick(dt: number) {
		cooldown = Math.max(0, cooldown - dt);

		if (conversation) {
			conversation = advanceConversation(conversation, actors, dt);
			if (isFinished(conversation)) {
				stopChatting();
			}
		}

		const chat = conversation;
		actors = actors.map((state, index) => {
			const character = characters[index];
			if (index === controlled) {
				return control(state, character, held, dt, maxX, ledges);
			}
			const seat = chat?.between.indexOf(index) ?? -1;
			if (chat && seat !== -1) {
				// Walk over to their spot (so they're not on top of each other), then stand and chat
				const speed = character.speed?.wander ?? WALK_SPEED;
				return gather(state, chat.spots[seat], chat.spots[1 - seat], speed, dt);
			}
			if (reducedMotion) {
				return state;
			}
			return step(state, character, dt, maxX, Math.random, ledges);
		});
		held.jump = false;

		if (!conversation && cooldown === 0 && !reducedMotion) {
			const free = actors.map((_, index) => index !== controlled);
			const between = findChatPartners(actors, free, dt);
			if (between) {
				const [a, b] = between;
				const bounds = chatBounds(actors[a], ledges, maxX);
				conversation = startConversation(between, chatSpots(actors[a], actors[b], bounds));
			}
		}
	}

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() =>
			characters.map((_, index) => actors[index] ?? createCharacter(maxX))
		);

		if (!animate) {
			// Stay put and hold still
			actors = start.map((state) => ({ ...state, mode: 'idle', elapsed: 0 }));
			conversation = null;
			return;
		}

		actors = start;
		let last = performance.now();
		let id = requestAnimationFrame(function frame(now) {
			// Cap the step so returning to a background tab doesn't teleport them
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			tick(dt);
			id = requestAnimationFrame(frame);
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

<!-- Sits one sprite pixel low so the characters' bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	bind:this={track}
	data-testid="character-track"
>
	{#each actors as current, index (characters[index].name)}
		{@const character = characters[index]}
		{@const frame = frameFor(current, character)}
		{@const shape = SHAPE_SCALES[shapeFor(current)]}
		{@const pressed = controlled === index}
		{@const bubble = line?.speaker === index ? line.bubble : undefined}
		<button
			bind:this={buttons[index]}
			type="button"
			class="character"
			data-testid="character"
			data-name={character.name}
			data-mode={current.mode}
			aria-pressed={pressed}
			aria-label={character.name}
			aria-describedby="{hintID}-{index}"
			title={pressed
				? undefined
				: `Click to control ${character.name}: ← → or A D to walk, ↑ or W to jump${downHint(character)}`}
			onclick={() => takeControl(index)}
			style:width="{SIZE}px"
			style:height="{SIZE}px"
			style:transform="translate({snap(current.x)}px, {-snap(current.y)}px)"
		>
			<span
				class="sprite"
				style:background-image="url('{character.src}')"
				style:background-size="{character.columns * SIZE}px {character.rows * SIZE}px"
				style:background-position="{-frame.column * SIZE}px {-frame.row * SIZE}px"
				style:transform="scale({frame.mirror ? -shape.x : shape.x}, {shape.y})"
			></span>
			{#if bubble}
				<span
					class="bubble"
					aria-hidden="true"
					data-testid="speech-bubble"
					data-bubble={bubble}
					style:width="{SIZE}px"
					style:height="{SIZE}px"
					style:background-size="{BUBBLE_COUNT * SIZE}px {SIZE}px"
					style:background-position="{-BUBBLE_COLUMNS[bubble] * SIZE}px 0"
				></span>
			{/if}
		</button>
		<span id="{hintID}-{index}" class="sr-only">
			Press to control {character.name}. Then use the left and right arrows or A and D to walk, and
			the up arrow or W to jump{downDescription(character)}. Press Escape to let go.
		</span>
	{/each}
</div>

<style>
	.track {
		position: absolute;
		inset-inline: 0;
		pointer-events: none;
	}

	.character {
		position: absolute;
		bottom: 0;
		left: 0;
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

	/* Floats just above their head, unaffected by facing or squashing */
	.bubble {
		position: absolute;
		bottom: calc(100% + 2px);
		left: 0;
		background-image: url('/speech-bubbles.png');
		background-repeat: no-repeat;
		image-rendering: pixelated;
		pointer-events: none;
		/* Grows out of its tail, which points down at the speaker */
		transform-origin: bottom center;
		/* A few chunky steps rather than a smooth tween, to suit the pixel art */
		animation: bubble-in 0.24s steps(4, end) both;
	}

	@keyframes bubble-in {
		0% {
			opacity: 0;
			transform: translateY(4px) scale(0.25);
		}
		60% {
			opacity: 1;
			transform: translateY(-2px) scale(1.125);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bubble {
			animation: none;
		}
	}
</style>
