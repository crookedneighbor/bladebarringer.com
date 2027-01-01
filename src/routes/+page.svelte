<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import Playground from '#lib/components/Character/Playground.svelte';
	import DigDown from '#lib/components/Dig/DigDown.svelte';
	import Astronaut from '#lib/components/Astronaut/Astronaut.svelte';
	import Backdrop from '#lib/components/Scenery/Backdrop.svelte';
	import { AstronautSky } from '#lib/components/Astronaut/astronautSky.svelte.js';
	import DebugMenu from '#lib/components/Debug/DebugMenu.svelte';
	import PauseOverlay from '#lib/components/Pause/PauseOverlay.svelte';
	import { dev } from '$app/env';
	import { pikuniku, uno } from '#lib/components/Character/characters.js';

	let { data } = $props();

	let heading = $state<HTMLElement>();
	/** Shared by the astronaut and the characters, who can catch it or draw it over */
	const astronaut = new AstronautSky();

	const linkClass =
		'underline decoration-dream-teal decoration-3 underline-offset-[6px] hover:text-dream-teal';
</script>

<SiteShell header={false}>
	{#snippet hero()}
		<!-- Isolated so the scenery can sit behind everything in it, but not behind the page.
		     `game` marks what pausing holds still (in app.css). -->
		<div class="game relative isolate flex flex-col gap-16 sm:gap-18">
			<!-- The scenery, faded a little as one layer so it reads as backdrop, not something to
			     play with -->
			<div class="scenery-layer">
				<!-- Mountains on the horizon -->
				<Backdrop />

				<!-- A cyclops sitting on the grass, behind the text and the characters. The toe of
				     his nearer boot is where the characters' walk ends. -->
				<img
					src="/cyclops.png"
					alt=""
					width="602"
					height="327"
					class="scenery cyclops"
					data-testid="scenery"
				/>
			</div>

			<!-- Now and then an astronaut zooms past, in front of the text -->
			<Astronaut sky={astronaut} />

			<!-- The text the characters play on: the heading, then a blank line, then the rest -->
			<div
				bind:this={heading}
				class="text-[clamp(32px,3.9vw,52px)] leading-[1.18] font-medium tracking-[-0.02em] phone-landscape:text-[clamp(20px,3.08vw,26px)] phone-landscape:leading-[1.4] narrow-phone-landscape:leading-[1.6]"
			>
				<h1>Hi, my name is <span data-pick>Blade</span>.</h1>

				<p class="mt-[1lh]">
					<span data-pick>During</span> the day, I write <span data-pick>software</span> for a
					<a
						class={linkClass}
						href="https://splice.com"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						music technology company
					</a>. In my spare time, I <span data-pick>help</span>
					<a
						class={linkClass}
						href="https://magic.wizards.com/"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						Magic
					</a>
					players
					<a
						class={linkClass}
						href="https://tagger.scryfall.com/"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						categorize artwork and cards
					</a>
					and make
					<a
						class={linkClass}
						href="https://bladebarringer.itch.io/"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						very tiny games
					</a>
					with my <span data-pick>friends</span>.<br />
					Find me
					<a
						class={linkClass}
						href="https://bandcamp.com/crookedneighbor"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						listening to music
					</a>, <span data-pick>reading</span>
					<a
						class={linkClass}
						href="https://en.wikipedia.org/wiki/The_Unbeatable_Squirrel_Girl"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						Squirrel Girl
					</a>
					or <span data-pick>playing</span>
					<a
						class={linkClass}
						href="https://deltarune.com/"
						target="_blank"
						rel="noreferrer"
						data-ledge
					>
						Deltarune
					</a>.
				</p>
			</div>

			<!-- The grass spans the window; the characters stay within the text column -->
			<div class="relative h-8">
				<div aria-hidden="true" class="grass h-8"></div>
				<!-- The cloud floats over the heading, down to the grass -->
				<Playground characters={[uno, pikuniku]} text={heading} {astronaut} />
			</div>

			<!-- Over the playground while the game's paused, with a way to carry on -->
			<PauseOverlay />
		</div>
	{/snippet}

	{#snippet bleed()}
		<DigDown layers={data.layers} bedrock={data.bedrock} />
	{/snippet}
</SiteShell>

{#if dev}
	<DebugMenu />
{/if}

<style>
	/* Behind the text, the astronaut and the characters, and faded together, so
	   overlapping scenery doesn't show through itself */
	.scenery-layer {
		position: absolute;
		inset: 0;
		z-index: -1;
		opacity: 0.7;
		pointer-events: none;
	}

	/* Scenery stands on the grass, behind the text and the characters */
	.scenery {
		position: absolute;
		z-index: -1;
		max-width: none;
		image-rendering: pixelated;
		pointer-events: none;
	}

	.cyclops {
		/* Sits on the grass, the rounded bottoms of his boots sunk a little into it. His hand
		   reaches lower than his boots, so it's tucked behind the grass. */
		bottom: calc(var(--spacing) * 8 - 13px);
		/* The toe of his nearer, lighter boot (94px in from the image's left edge) sits at
		   the right edge of the text column, as far as the characters can walk */
		left: calc(100% - 94px);
	}

	/* 16×16 pixel-art tile, repeated across and drawn at 2× with crisp pixels */
	.grass {
		background-image: url('/grass-tile.png');
		background-repeat: repeat-x;
		background-size: 32px 32px;
		image-rendering: pixelated;
		/* break out of the centered content column to span the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
	}
</style>
