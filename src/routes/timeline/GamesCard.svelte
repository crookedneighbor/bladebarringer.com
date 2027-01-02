<!--
	@component
	A year's game jam games, all on one card. Hovering doesn't say any more about each, as there's
	only room for their names.

	TODO: create a dedicated page for each game, like the playlists have, and link to those
	instead of itch.io. Each game's blurb, jam and placing are in `games.ts`, but aren't shown
	anywhere until then.
-->
<script lang="ts">
	import { formatMonth } from '#lib/timeline-helpers.js';
	import { editing } from './editing.svelte.js';
	import type { YearOfGames } from './layout.js';
	import { CARD, cardEmphasis, FADE } from './styles.js';
	import { getView } from './view.svelte.js';

	let { card, top }: { card: YearOfGames; top: number } = $props();

	const view = getView();
	let { name, games, start, end } = $derived(card);
	/** `May – Dec 2026`, or just `May 2026` when they're all from the one month */
	let months = $derived(
		start === end ? formatMonth(end) : `${formatMonth(start).slice(0, 3)} – ${formatMonth(end)}`
	);
</script>

<div
	class="place absolute"
	style:top="{top}px"
	style:left={view.across().left}
	style:right={view.across().right}
>
	<article
		class={[
			CARD,
			'border-dream-cream bg-dream-cream',
			FADE,
			cardEmphasis[view.emphasis(name)],
			editing.on && 'cursor-pointer'
		]}
		bind:offsetHeight={view.heights[name]}
		{...view.pointing(name)}
	>
		<p class="text-[13px] font-semibold tracking-wider uppercase">
			Game jams · {months}
		</p>
		<h3 class="flex items-center gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em]">
			<!-- A game controller -->
			<svg viewBox="0 0 24 24" class="size-10 shrink-0" aria-hidden="true">
				<path
					fill="currentColor"
					fill-rule="evenodd"
					d="M7 6h10a5 5 0 0 1 4.9 4l1 5.2a3 3 0 0 1-5.2 2.6L15.5 16h-7l-2.2 1.8a3 3 0 0 1-5.2-2.6l1-5.2A5 5 0 0 1 7 6zM7 9v1.5H5.5V12H7v1.5h1.5V12H10v-1.5H8.5V9zm9 .5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2.2 2.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
				/>
			</svg>
			{games.length} tiny {games.length === 1 ? 'game' : 'games'}
		</h3>
		<ul class="flex flex-wrap gap-x-4 gap-y-1 leading-normal">
			{#each games as game (game.name)}
				<li onclickcapture={view.picking('games', game.name)}>
					<a
						href={game.href}
						target="_blank"
						rel="noreferrer"
						class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
					>
						{game.name}
					</a>
				</li>
			{/each}
		</ul>
	</article>
</div>
