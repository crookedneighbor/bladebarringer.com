<!--
	@component
	Game jam games, down the top of the After hours column, joined by a dotted trail. Pointing at
	one shows what it's about and how it placed in its jam.
-->
<script lang="ts">
	import type { Game } from '#lib/games.js';
	import { formatMonth } from '#lib/timeline-helpers.js';
	import { gameRows, gamesHeight } from './layout.js';
	import { GAME_ICON, GAME_ROW } from './measurements.js';
	import { FADE, lineClasses, MARKDOWN } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		blurb
	}: {
		/** A game's blurb, as HTML */
		blurb: (game: Game) => string;
	} = $props();

	const view = getView();
	let rows = $derived(gameRows(view.games));

	/** "1st", "2nd", "3rd", "4th", … "11th", "12th", "13th", … "21st" */
	function ordinal(place: number) {
		const suffixes: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
		return `${place}${suffixes[new Intl.PluralRules('en', { type: 'ordinal' }).select(place)]}`;
	}
</script>

<div
	class="games absolute top-0 z-40"
	style:left={view.across().left}
	style:right="0"
	style:height="{gamesHeight(view.games)}px"
>
	<svg aria-hidden="true" class="absolute inset-0 size-full overflow-visible">
		{#each rows.slice(1) as row, i (row.game.name)}
			<line
				x1={rows[i].centre.x}
				y1={rows[i].centre.y}
				x2={row.centre.x}
				y2={row.centre.y}
				class={['stroke-dream-teal', FADE, view.focused && 'opacity-30']}
				stroke-width="1.5"
				stroke-dasharray="2 4"
			/>
		{/each}
	</svg>

	<ul aria-label="Games made for game jams">
		{#each rows as { game, x, y } (game.name)}
			<!-- The one pointed at goes in front, so its popover covers the rows below -->
			<li
				class={['absolute right-0', view.focused === game.name && 'z-10']}
				style:left="{x}px"
				style:top="{y}px"
				{...view.pointing(game.name, { list: 'games' })}
			>
				<a
					href={game.href}
					target="_blank"
					rel="noreferrer"
					class={[
						'group flex items-center gap-2.5 outline-dream-cream focus-visible:outline-2',
						FADE,
						lineClasses[view.lineEmphasis(game.name)]
					]}
					style:height="{GAME_ROW}px"
				>
					<!-- A game controller -->
					<svg
						viewBox="0 0 24 24"
						class="shrink-0 transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 motion-reduce:transition-none"
						style:width="{GAME_ICON}px"
						style:height="{GAME_ICON}px"
						aria-hidden="true"
					>
						<path
							fill="currentColor"
							fill-rule="evenodd"
							d="M7 6h10a5 5 0 0 1 4.9 4l1 5.2a3 3 0 0 1-5.2 2.6L15.5 16h-7l-2.2 1.8a3 3 0 0 1-5.2-2.6l1-5.2A5 5 0 0 1 7 6zM7 9v1.5H5.5V12H7v1.5h1.5V12H10v-1.5H8.5V9zm9 .5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm2.2 2.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
						/>
					</svg>
					<span class="truncate text-lg font-medium">{game.name}</span>
					<span class="shrink-0 text-[15px] opacity-70">{formatMonth(game.month)}</span>
					<span class="sr-only">
						, for {game.jam.name}{#if game.rank}: placed {ordinal(game.rank.overall)} of {game.rank
								.of}{/if}
					</span>
				</a>

				<!-- What it's about and how it placed, under its title -->
				{#if view.focused === game.name}
					<div
						class="absolute left-8 flex w-80 max-w-[calc(100%-2rem)] flex-col gap-1.5 border-2 border-dream-navy bg-dream-cream px-4 py-3 text-dream-navy shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
						style:top="{GAME_ROW - 2}px"
					>
						<p class={['leading-snug', MARKDOWN]}>
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
							{@html blurb(game)}
						</p>
						<!-- The jam, what it was about, and how the game placed in it -->
						<div class="flex flex-col gap-0.5 border-t border-current/30 pt-1.5 text-[15px]">
							<a
								href={game.jam.href}
								target="_blank"
								rel="noreferrer"
								class="self-start text-[13px] font-semibold tracking-wider uppercase underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
							>
								{game.jam.name}
							</a>
							{#if game.jam.theme}
								<p class="leading-snug">Theme: “{game.jam.theme}”</p>
							{/if}
							{#if game.rank}
								<p class="leading-snug">
									<strong>{ordinal(game.rank.overall)}</strong> of {game.rank.of} overall
									{#if game.best}
										· <strong>{ordinal(game.best.rank)}</strong> in {game.best.category}
									{/if}
								</p>
							{/if}
						</div>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
</div>
