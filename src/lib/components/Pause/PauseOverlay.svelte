<script lang="ts">
	import { pause } from './pause.svelte';

	const id = $props.id();
	let overlay = $state<HTMLElement>();
	let playButton = $state<HTMLButtonElement>();
	/** How far the top of the page is above the playground, so the overlay reaches up to it */
	let above = $state(0);
	/** Where the keyboard was before pausing moved it to Play, to hand it back on playing */
	let returnFocus: HTMLElement | null = null;

	function measureAbove() {
		const parent = overlay?.parentElement;
		above = parent ? parent.getBoundingClientRect().top + window.scrollY : 0;
	}

	$effect(() => {
		if (pause.paused) {
			measureAbove();
		}
	});

	// Paused with the pause button, the keyboard goes to Play. Not when it's
	// paused for being away: the player's elsewhere, and their focus with them.
	$effect(() => {
		if (pause.byPlayer && playButton) {
			returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			playButton.focus();
		}
	});

	// Escape plays too, unless it's for a dialog that's open, like the achievements book
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && pause.paused && !document.querySelector('dialog[open]')) {
			play();
		}
	}

	function play() {
		const focusWasHere = !!overlay?.contains(document.activeElement);
		pause.byPlayer = false;
		// Clicking here puts the window back in focus, so it's no longer away either
		pause.away = false;
		if (focusWasHere) {
			returnFocus?.focus();
		}
		returnFocus = null;
	}
</script>

<svelte:window onresize={measureAbove} {onkeydown} />

<!-- Over the playground only, from the top of the page down to the grass, while the game's paused -->
<div
	bind:this={overlay}
	class="pause-overlay"
	class:shown={pause.paused}
	role="group"
	aria-labelledby="{id}-title"
	hidden={!pause.paused}
	style:top="{-above}px"
	data-testid="pause-overlay"
>
	<p class="title" id="{id}-title">Paused</p>
	<button
		bind:this={playButton}
		type="button"
		class="play"
		onclick={play}
		data-testid="pause-overlay-play"
	>
		<svg viewBox="0 0 10 10" aria-hidden="true">
			<path d="M2 1 L9 5 L2 9 Z" />
		</svg>
		Play
	</button>
</div>

<style>
	.pause-overlay {
		position: absolute;
		bottom: 0;
		/* Above the characters, the cloud and the astronaut: all of the playground */
		z-index: 800;
		/* Break out of the centered content column to cross the whole window, as the grass does */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
		flex-direction: column;
		align-items: center;
		justify-content: center;
		/* The page's navy, darkened */
		background: rgb(16 21 50 / 0.82);
		color: var(--color-dream-cream);
		text-align: center;
	}

	.pause-overlay.shown {
		display: flex;
	}

	.title {
		margin: 0 0 20px;
		font-size: clamp(40px, 8vw, 72px);
		font-weight: 700;
		letter-spacing: 0.2em;
		/* The letter spacing trails after the last letter too: balance it on the left */
		padding-left: 0.2em;
		text-transform: uppercase;
		line-height: 1;
	}

	.play {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		min-height: 48px;
		padding: 8px 22px;
		border: 3px solid var(--color-dream-cream);
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 20px;
		font-weight: 600;
		cursor: pointer;
	}

	.play:hover,
	.play:focus-visible {
		background: var(--color-dream-teal);
	}

	.play:focus-visible {
		outline: 3px solid var(--color-dream-mint);
		outline-offset: 3px;
	}

	.play svg {
		width: 16px;
		height: 16px;
		fill: currentColor;
	}
</style>
