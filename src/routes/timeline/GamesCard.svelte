<!--
	@component
	A year's game jam games, all on one card: their covers stacked up over the months they came
	out in, and more about the one that's been clicked underneath.

	TODO: create a dedicated page for each game, like the playlists have, and link to those
	instead of itch.io.
-->
<script lang="ts">
	import type { Game } from '#lib/games.js';
	import { formatPlacing, shortMonth } from '#lib/timeline-helpers.js';
	import Disclosure from './Disclosure.svelte';
	import { editing } from './editing.svelte.js';
	import { gamesByMonth, narrowMonths, type YearOfGames } from './layout.js';
	import { GAME_TILE } from './measurements.js';
	import { LINK, MARKDOWN } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		card,
		blurb,
		height
	}: {
		card: YearOfGames;
		/** What a game's about, as HTML */
		blurb: (game: Game) => string;
		/** Its row's */
		height: number;
	} = $props();

	const view = getView();
	let { name, games, start, end } = $derived(card);
	let months = $derived(gamesByMonth(card));
	/** `May – Dec`, or just `May` when they're all from the one month. The year's in the title. */
	let span = $derived(
		start === end ? shortMonth(end) : `${shortMonth(start)} – ${shortMonth(end)}`
	);

	/** The last game clicked */
	let chosen = $state<string>();
	/** The one there's more about: the one open in the editor, or that, or else the newest */
	let shown = $derived(
		games.find((game) => editing.on && game.name === editing.item?.name) ??
			games.find((game) => game.name === chosen) ??
			games[0]
	);
</script>

<Disclosure
	{name}
	title="{games.length} {games.length === 1 ? 'game' : 'games'} · {start.slice(0, 4)}"
	dates={span}
	{height}
	outlined
>
	{#snippet icon()}
		<!-- A game controller -->
		<svg viewBox="0 0 24 24" class="size-7 shrink-0" aria-hidden="true">
			<path
				fill="currentColor"
				fill-rule="evenodd"
				d="M7 6h10a5 5 0 0 1 4.9 4l1 5.2a3 3 0 0 1-5.2 2.6L15.5 16h-7l-2.2 1.8a3 3 0 0 1-5.2-2.6l1-5.2A5 5 0 0 1 7 6zM7 9v1.5H5.5V12H7v1.5h1.5V12H10v-1.5H8.5V9zm9 .5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2.2 2.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
			/>
		</svg>
	{/snippet}
	<ol
		class="mt-1 grid grid-cols-[repeat(var(--narrow),minmax(0,var(--tile)))] gap-y-3 @sm:grid-cols-[repeat(var(--wide),minmax(0,var(--tile)))]"
		style:--tile="{GAME_TILE}px"
		style:--narrow={narrowMonths(months.length)}
		style:--wide={months.length}
	>
		{#each months as { month, games } (month)}
			<li class="flex flex-col justify-end">
				{#each games as game (game.name)}
					<button
						type="button"
						aria-label={game.name}
						aria-pressed={shown === game}
						class={[
							'block cursor-pointer border-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dream-navy',
							shown === game ? 'border-dream-navy' : 'border-transparent hover:border-dream-teal'
						]}
						onclickcapture={view.picking('games', game.name)}
						onclick={() => (chosen = game.name)}
					>
						{@render cover(game, 'aspect-square w-full')}
					</button>
				{/each}
				<span
					class="mt-0.5 border-t-2 border-dream-navy pt-1 text-center text-[13px] leading-tight font-semibold"
				>
					{shortMonth(month)}
				</span>
			</li>
		{/each}
	</ol>

	<!-- All of them in the same place with only one visible, so the card's always as tall as the
		     longest needs, and what's below it stays put -->
	<div class="mt-2 grid" aria-live="polite">
		{#each games as game (game.name)}
			<div
				class={[
					'col-start-1 row-start-1 flex flex-col gap-x-4 gap-y-2 @sm:flex-row',
					shown !== game && 'invisible'
				]}
				onclickcapture={view.picking('games', game.name)}
			>
				{@render cover(game, 'h-25 w-[126px] shrink-0')}
				<div class="min-w-0 leading-normal">
					<h4 class="text-lg leading-snug font-semibold">{game.name}</h4>
					<p class={MARKDOWN}>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
						{@html blurb(game)}
					</p>
					<p class="text-[15px] font-medium text-dream-deep">{formatPlacing(game)}</p>
					<p class="font-medium">
						<a href={game.href} target="_blank" rel="noreferrer" class={LINK}>Play on itch.io</a>
					</p>
				</div>
			</div>
		{/each}
	</div>
</Disclosure>

<!-- A game's cover, or a plain tile with its first letter without one -->
{#snippet cover(game: Game, size: string)}
	{#if game.cover}
		<img src={game.cover} alt="" loading="lazy" class={['object-cover', size]} />
	{:else}
		<span
			aria-hidden="true"
			class={[
				'flex items-center justify-center bg-dream-teal text-2xl font-semibold text-dream-cream',
				size
			]}
		>
			{game.name.slice(0, 1)}
		</span>
	{/if}
{/snippet}
