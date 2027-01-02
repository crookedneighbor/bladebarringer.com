<!--
	@component
	A year's game jam games, all on one card: their covers stacked up over the months they came
	out in, and more about the one being pointed at underneath. On a touch screen, the first tap
	on a cover shows what it is, and another opens it.

	TODO: create a dedicated page for each game, like the playlists have, and link to those
	instead of itch.io.
-->
<script lang="ts">
	import type { Game } from '#lib/games.js';
	import { formatMonth, formatPlacing, shortMonth } from '#lib/timeline-helpers.js';
	import { editing } from './editing.svelte.js';
	import { gamesByMonth, narrowMonths, type YearOfGames } from './layout.js';
	import { GAME_TILE } from './measurements.js';
	import { CARD, cardEmphasis, FADE, MARKDOWN } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		card,
		blurb,
		top
	}: {
		card: YearOfGames;
		/** What a game's about, as HTML */
		blurb: (game: Game) => string;
		top: number;
	} = $props();

	const view = getView();
	const id = $props.id();
	let { name, games, start, end } = $derived(card);
	let months = $derived(gamesByMonth(card));
	/** `May – Dec 2026`, or just `May 2026` when they're all from the one month */
	let span = $derived(
		start === end ? formatMonth(end) : `${shortMonth(start)} – ${formatMonth(end)}`
	);

	/** The last game pointed at or tabbed to */
	let pointedAt = $state<string>();
	/** The one there's more about: that, or the one open in the editor, or else the newest */
	let shown = $derived(
		games.find((game) => game.name === pointedAt) ??
			games.find((game) => editing.on && game.name === editing.item?.name) ??
			games[0]
	);

	/** Whether the tap going on is the first on a cover, so shows it rather than opening it */
	let firstTap = false;

	/** For a cover's link to spread, so it shows more about its game */
	function showing(game: Game) {
		const show = () => (pointedAt = game.name);
		return {
			onpointerenter: (event: PointerEvent) => {
				if (event.pointerType !== 'touch') show();
			},
			// Before the tap focuses the link, which shows it
			onpointerdown: (event: PointerEvent) => {
				firstTap = event.pointerType === 'touch' && shown !== game;
			},
			onfocus: show,
			onclick: (event: MouseEvent) => {
				if (firstTap) event.preventDefault();
				firstTap = false;
				show();
			}
		};
	}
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
			'@container',
			'border-dream-cream bg-dream-cream',
			FADE,
			cardEmphasis[view.emphasis(name)],
			editing.on && 'cursor-pointer'
		]}
		bind:offsetHeight={view.heights[name]}
		{...view.pointing(name)}
	>
		<p class="text-[13px] font-semibold tracking-wider uppercase">
			Game jams · {span}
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
		<ol
			class="mt-1 grid grid-cols-[repeat(var(--narrow),minmax(0,var(--tile)))] gap-y-3 @sm:grid-cols-[repeat(var(--wide),minmax(0,var(--tile)))]"
			style:--tile="{GAME_TILE}px"
			style:--narrow={narrowMonths(months.length)}
			style:--wide={months.length}
		>
			{#each months as { month, games } (month)}
				<li class="flex flex-col justify-end">
					{#each games as game (game.name)}
						<a
							href={game.href}
							target="_blank"
							rel="noreferrer"
							aria-label={game.name}
							aria-describedby="{id}-{card.games.indexOf(game)}"
							class={[
								'block border-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dream-navy',
								shown === game ? 'border-dream-navy' : 'border-transparent'
							]}
							onclickcapture={view.picking('games', game.name)}
							{...showing(game)}
						>
							{@render cover(game, 'aspect-square w-full')}
						</a>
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
		<div class="mt-2 grid">
			{#each games as game, i (game.name)}
				<div
					class={[
						'col-start-1 row-start-1 flex flex-col gap-x-4 gap-y-2 @sm:flex-row',
						shown !== game && 'invisible'
					]}
					onclickcapture={view.picking('games', game.name)}
				>
					{@render cover(game, 'h-25 w-[126px] shrink-0')}
					<div class="min-w-0 leading-normal">
						<h4 class="text-lg leading-snug font-semibold">
							<a
								href={game.href}
								target="_blank"
								rel="noreferrer"
								class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
							>
								{game.name}
							</a>
						</h4>
						<div id="{id}-{i}">
							<p class={MARKDOWN}>
								<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
								{@html blurb(game)}
							</p>
							<p class="text-[15px] font-medium text-dream-deep">{formatPlacing(game)}</p>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</article>
</div>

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
