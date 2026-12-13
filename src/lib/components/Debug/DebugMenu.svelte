<script lang="ts">
	import { SPEEDS, debug } from './debug.svelte';

	// CSS animations (the moon rising, letters popping, the astronaut's
	// kicking) keep in step with the page's time too. New ones start all the
	// time, so check now and then rather than once.
	$effect(() => {
		const speed = debug.speed;
		const match = () => {
			for (const animation of document.getAnimations()) {
				if (animation.playbackRate !== speed) {
					animation.playbackRate = speed;
				}
			}
		};
		match();
		const timer = setInterval(match, 200);
		return () => clearInterval(timer);
	});

	// The letters to bonk and the underlines to stand on are the page's own,
	// so they're outlined from here (see the styles below)
	$effect(() => {
		document.documentElement.classList.toggle('debug-boxes', debug.boxes);
		return () => document.documentElement.classList.remove('debug-boxes');
	});
</script>

<details class="debug-menu" data-testid="debug-menu">
	<summary>Debug</summary>
	<fieldset>
		<legend>Speed</legend>
		<div class="row">
			{#each SPEEDS as speed (speed)}
				<button
					type="button"
					aria-pressed={debug.speed === speed}
					onclick={() => (debug.speed = speed)}
				>
					{speed}×
				</button>
			{/each}
		</div>
	</fieldset>
	<fieldset>
		<legend>Show</legend>
		<div class="row">
			<button type="button" aria-pressed={debug.boxes} onclick={() => (debug.boxes = !debug.boxes)}>
				Hit boxes
			</button>
		</div>
	</fieldset>
	<fieldset>
		<legend>Make it happen</legend>
		<div class="row">
			{#each debug.events as event (event)}
				<button type="button" onclick={event.run}>{event.name}</button>
			{:else}
				<span>Nothing to set off here</span>
			{/each}
		</div>
	</fieldset>
	{#each debug.lists as list (list)}
		{@const items = list.items()}
		<details class="list">
			<summary>{list.name} ({items.length})</summary>
			<ol>
				{#each items as item, i (i)}
					<li>
						<strong>{item.title}</strong>
						{#if item.detail}<span>{item.detail}</span>{/if}
					</li>
				{:else}
					<li>None</li>
				{/each}
			</ol>
		</details>
	{/each}
</details>

<style>
	.debug-menu {
		position: fixed;
		bottom: 12px;
		left: 12px;
		z-index: 1000;
		max-width: 320px;
		padding: 6px 10px;
		border: 2px solid var(--color-dream-navy);
		border-radius: 6px;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font:
			13px/1.4 ui-monospace,
			monospace;
	}

	/* Out of the way of the on-screen controls along the bottom */
	@media (hover: none) and (pointer: coarse) {
		.debug-menu {
			top: 12px;
			bottom: auto;
		}
	}

	summary {
		cursor: pointer;
		font-weight: 600;
	}

	.list {
		margin-top: 6px;
	}

	.list ol {
		max-height: 40vh;
		margin: 4px 0 0;
		padding-left: 2.2em;
		overflow-y: auto;
		list-style: decimal;
	}

	.list li {
		margin-bottom: 4px;
	}

	.list li span {
		display: block;
		opacity: 0.7;
	}

	fieldset {
		margin-top: 6px;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 4px;
		opacity: 0.7;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	button {
		padding: 2px 8px;
		border: 1px solid currentColor;
		border-radius: 4px;
		cursor: pointer;
	}

	button:hover,
	button[aria-pressed='true'] {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	/* Hit boxes: letters that can be bonked or picked up, and links to stand on */
	:global(.debug-boxes [data-pick]) {
		outline: 1px dashed #e0399a;
		outline-offset: -1px;
	}

	:global(.debug-boxes [data-ledge]) {
		outline: 1px dashed #1c9c5b;
	}
</style>
