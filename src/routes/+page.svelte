<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import Playground from '#lib/components/Character/Playground.svelte';
	import DigDown from '#lib/components/Dig/DigDown.svelte';
	import Astronaut from '#lib/components/Astronaut/Astronaut.svelte';
	import Backdrop from '#lib/components/Scenery/Backdrop.svelte';
	import { AstronautSky } from '#lib/components/Astronaut/astronautSky.svelte.js';
	import DebugMenu from '#lib/components/Debug/DebugMenu.svelte';
	import PauseOverlay from '#lib/components/Pause/PauseOverlay.svelte';
	import { home } from '#lib/home.js';
	import { dev } from '$app/env';
	import { pikuniku, uno } from '#lib/components/Character/characters.js';
	import { editing } from './editing.svelte.js';

	let { data } = $props();

	let heading = $state<HTMLElement>();
	/** Shared by the astronaut and the characters, who can catch it or draw it over */
	const astronaut = new AstronautSky();

	/** Only on the dev server: editing the page right on it */
	const editor = import.meta.env.DEV ? import('./HomeEditor.svelte') : undefined;

	/** While it's being edited, the page shows the edits as they're made */
	let words = $derived((editing.on && editing.cleaned) || home);
	/** The Markdown renderer, while editing, for the heading and intro as they're typed */
	let render = $derived(editing.on ? editing.markdown : undefined);

	/** The ground under the page: a layer for each playlist's year */
	let layers = $derived(
		data.playlists.map((playlist) => ({
			year: playlist.year,
			playlist,
			note: words.years.find(({ year }) => year === playlist.year)
		}))
	);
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
			{#if !editing.on}
				<Astronaut sky={astronaut} />
			{/if}

			<!-- The text the characters play on: the heading, then a blank line, then the rest.
			     Drawn afresh when editing starts or stops, as they may have moved its letters. -->
			{#key editing.on}
				<div
					bind:this={heading}
					class="words text-[clamp(32px,3.9vw,52px)] leading-[1.18] font-medium tracking-[-0.02em] phone-landscape:text-[clamp(20px,3.08vw,26px)] phone-landscape:leading-[1.4] narrow-phone-landscape:leading-[1.6]"
				>
					<!-- eslint-disable svelte/no-at-html-tags -- my own Markdown, rendered at build -->
					<h1 data-edit="heading">
						{@html render ? render.homeHeading(words.heading) : data.heading}
					</h1>
					<div data-edit="intro">
						{@html render ? render.homeIntro(words.intro) : data.intro}
					</div>
					<!-- eslint-enable svelte/no-at-html-tags -->
				</div>
			{/key}

			<!-- The grass spans the window; the characters stay within the text column -->
			<div class="relative h-8">
				<div aria-hidden="true" class="grass h-8"></div>
				<!-- The cloud floats over the heading, down to the grass -->
				{#if !editing.on}
					<Playground characters={[uno, pikuniku]} text={heading} {astronaut} />
				{/if}
			</div>

			<!-- Over the playground while the game's paused, with a way to carry on -->
			{#if !editing.on}
				<PauseOverlay />
			{/if}
		</div>
	{/snippet}

	{#snippet bleed()}
		<DigDown {layers} {words} bedrock={data.bedrock} />
	{/snippet}
</SiteShell>

{#if dev}
	<DebugMenu />
{/if}

{#if editor}
	{#await editor then { default: HomeEditor }}
		<HomeEditor file={home} playlists={data.playlists} />
	{/await}
{/if}

<style>
	/* The intro's Markdown: a blank line before each paragraph */
	.words :global(p) {
		margin-top: 1lh;
	}

	/* Their underlines are ledges the characters can stand on */
	.words :global(a) {
		text-decoration: underline 3px var(--color-dream-teal);
		text-underline-offset: 6px;
	}

	.words :global(a:hover) {
		color: var(--color-dream-teal);
	}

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
