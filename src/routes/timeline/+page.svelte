<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		entrySpan,
		formatEntrySpan,
		formatMonth,
		formatSpan,
		interlock,
		monthIndex,
		positionOnSpine,
		sortTimeline,
		spreadYears,
		yearsBetween,
		timeline,
		type TimelineEntry
	} from '#lib/timeline.js';
	import { games as allGames } from '#lib/games.js';

	let { data } = $props();

	/** The jam games that go on the timeline, newest first, wherever they are in the list */
	const games = allGames
		.filter((game) => !game.hidden)
		.toSorted((a, b) => b.month.localeCompare(a.month));

	/** Newest first, the order they're read in down the page */
	const entries = sortTimeline(timeline);

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source'
	};

	/** Jobs are mint cards; open source is cream */
	const cardClasses = {
		work: 'border-dream-mint bg-dream-mint',
		'open-source': 'border-dream-cream bg-dream-cream'
	};

	// The layout's measurements, in px
	/** The Now marker at the top of the spine, and the middle of it */
	const NOW_Y = 24;
	/** The jam games come first, below the Now marker, a row each, newest first */
	const GAMES_TOP = 64;
	const GAME_ROW = 40;
	/** How far a game's icon can wander out from the column's edge, so they zig-zag down */
	const GAME_WANDER = 36;
	const GAME_ICON = 22;
	/** Where the first card starts, below the games */
	const CARDS_TOP = GAMES_TOP + games.length * GAME_ROW + 24;
	/** Each year label on the spine between two cards adds this much space between them */
	const YEAR_ROOM = 32;
	/** Between two cards on the same side */
	const CARD_GAP = 20;
	/** At least this between one card's top and the next one's, whichever side it's on */
	const CARD_STEP = 48;
	/** Each side of the spine, between it and the cards; the year markers sit in it */
	const HALF_GUTTER = 48;
	/** A year marker's width, and how far down from its card's top its middle is */
	const MARKER_WIDTH = 56;
	const MARKER_MIDDLE = 29;
	/** Narrow, the spine runs down the left with the cards to its right */
	const NARROW_SPINE = MARKER_WIDTH / 2;
	const NARROW_CARDS_LEFT = MARKER_WIDTH + 20;
	/** How far into a card's column its finishing line runs */
	const LINE_INSET = 32;
	/** From this wide, jobs go left of the spine and open source right; narrower, one column */
	const COLUMNS_FROM = 640;

	/** Measured once the page is up; until then, as wide as the page gets */
	let width = $state(1100);
	let columns = $derived(width >= COLUMNS_FROM);
	let cardWidth = $derived(columns ? (width - HALF_GUTTER * 2) / 2 : width - NARROW_CARDS_LEFT);

	/** Each card's measured height, by name, once it's on the page */
	let heights = $state<Record<string, number>>({});

	/**
	 * A card's height, or until it's been measured (as when the page is built), a guess from
	 * how many lines its text will wrap to
	 */
	function cardHeight(entry: TimelineEntry) {
		const measured = heights[entry.name];
		if (measured !== undefined) return measured;

		const lettersPerLine = (cardWidth - 52) / 7.6;
		const summaryLines = Math.ceil((entry.summary?.length ?? 0) / lettersPerLine);
		const roleLines = entry.roles.length > 1 ? entry.roles.length : 0;
		return 144 + summaryLines * 24 + roleLines * 37;
	}

	/** The years a card starts in, which its own marker shows on the spine */
	const startYears = new Set(entries.map((entry) => entrySpan(entry).start.slice(0, 4)));

	/** How many other years go on the spine above each card, after the one before it */
	const yearsAbove = entries.map((entry, i) => {
		const newer = i === 0 ? (games.at(-1)?.month ?? data.now) : entrySpan(entries[i - 1]).start;
		return yearsBetween(newer, entrySpan(entry).start, startYears).length;
	});

	let tops = $derived(
		interlock(
			entries.map((entry, i) => ({
				side: columns && entry.kind === 'open-source' ? 1 : 0,
				height: cardHeight(entry),
				room: yearsAbove[i] * YEAR_ROOM
			})),
			{ start: CARDS_TOP, gap: CARD_GAP, step: CARD_STEP }
		)
	);

	let height = $derived(Math.max(...entries.map((entry, i) => tops[i] + cardHeight(entry))));

	/** Now at the top, then each game and each card's start, down the spine */
	let points = $derived([
		{ month: data.now, y: NOW_Y },
		...games.map((game, i) => ({ month: game.month, y: GAMES_TOP + (i + 0.5) * GAME_ROW })),
		...entries.map((entry, i) => ({ month: entrySpan(entry).start, y: tops[i] + MARKER_MIDDLE }))
	]);

	/** Every other year, labelled on the spine evenly between the points either side of it */
	let years = $derived(spreadYears(points, startYears));

	/** All of them, for placing the ends between */
	let markers = $derived(
		[...points, ...years]
			.map(({ month, y }) => ({ month: monthIndex(month), y }))
			.sort((a, b) => a.y - b.y)
	);

	/**
	 * The name of the card being pointed at or tabbed into, which stands out while everything
	 * else dims. By name, as `$state` would wrap an entry in a proxy that's never `===` it.
	 */
	let focused = $state<string>();

	type Emphasis = 'rest' | 'lit' | 'dim';

	function emphasis(entry: TimelineEntry): Emphasis {
		if (!focused) return 'rest';
		return focused === entry.name ? 'lit' : 'dim';
	}

	function focus(entry: TimelineEntry) {
		focused = entry.name;
	}

	function blur(entry: TimelineEntry) {
		if (focused === entry.name) focused = undefined;
	}

	const FADE = 'transition duration-150 motion-reduce:transition-none';

	const cardEmphasis: Record<Emphasis, string> = {
		rest: '',
		lit: 'outline-2 outline-offset-4 outline-dream-cream',
		dim: 'opacity-30'
	};

	const markEmphasis: Record<Emphasis, string> = {
		rest: 'bg-dream-mint',
		lit: 'z-20 bg-dream-cream',
		dim: 'bg-dream-mint opacity-30'
	};

	const markerEmphasis: Record<Emphasis, string> = {
		rest: 'border-dream-mint bg-dream-navy',
		lit: 'border-dream-cream bg-dream-cream text-dream-navy',
		dim: 'border-dream-teal bg-dream-navy text-dream-cream/40'
	};

	/** Now stands out with a card that's still going, and dims with one that isn't */
	let nowState = $derived.by((): Emphasis => {
		const entry = entries.find((each) => each.name === focused);
		if (!entry) return 'rest';
		return entrySpan(entry).end ? 'dim' : 'lit';
	});

	const nowEmphasis: Record<Emphasis, string> = {
		rest: 'border-dream-cream bg-dream-cream text-dream-navy',
		lit: 'border-dream-cream bg-dream-cream text-dream-navy outline-2 outline-offset-2 outline-dream-cream',
		dim: 'border-dream-teal bg-dream-navy text-dream-cream/40'
	};

	/**
	 * The lit card's finishing line, from behind its top up its column to where it ended (or
	 * up to Now, if it hasn't), then into the spine. In front of the cards it passes, so it
	 * can be followed all the way. Only with a column each side; on a phone the cards are one
	 * column, with no room beside them for it.
	 */
	let litLine = $derived.by(() => {
		const i = entries.findIndex((entry) => entry.name === focused);
		if (!columns || i === -1) return undefined;

		const entry = entries[i];
		const { end } = entrySpan(entry);
		return {
			left: entry.kind === 'work',
			top: end ? positionOnSpine(markers, monthIndex(end)) : NOW_Y,
			// Starts a little inside the card, so it comes out from behind its top edge
			bottom: tops[i] + 10,
			label: end && `Ended ${formatMonth(end)}`
		};
	});

	/**
	 * Each jam game, a row each down the top of the After hours column: a controller with its
	 * title beside it. Each wanders out a little from the column's edge, by the golden ratio so
	 * neighbours don't line up, and a dotted trail joins them in order.
	 */
	const gameRows = games.map((game, i) => {
		const x = ((i * 0.618) % 1) * GAME_WANDER;
		return {
			game,
			/** Where the row starts, in px from the column's edge */
			x,
			/** Its row's top */
			y: GAMES_TOP + i * GAME_ROW,
			/** The middle of its icon, for the trail joining them */
			centre: { x: x + GAME_ICON / 2, y: GAMES_TOP + i * GAME_ROW + GAME_ROW / 2 }
		};
	});

	function gameEmphasis(name: string): Emphasis {
		if (!focused || games.every((game) => game.name !== focused)) {
			return focused ? 'dim' : 'rest';
		}
		return focused === name ? 'lit' : 'rest';
	}

	const gameClasses: Record<Emphasis, string> = {
		rest: 'text-dream-cream',
		lit: 'text-dream-mint',
		dim: 'text-dream-cream opacity-30'
	};

	/** Leaving a game's row, unless it's for its popover's link, which is in the row too */
	function leaveGame(event: FocusEvent, name: string) {
		const row = event.currentTarget as HTMLElement;
		if (row.contains(event.relatedTarget as Node | null)) return;
		if (focused === name) focused = undefined;
	}

	/** "1st", "2nd", "3rd", "4th", … "11th", "12th", "13th", … "21st" */
	function ordinal(place: number) {
		const suffixes: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
		return `${place}${suffixes[new Intl.PluralRules('en', { type: 'ordinal' }).select(place)]}`;
	}

	/** Where a card goes across: its side of the spine, or the one column */
	function cardStyle(entry: TimelineEntry) {
		if (!columns) return { left: `${NARROW_CARDS_LEFT}px`, right: '0' };
		if (entry.kind === 'work') return { left: '0', right: `calc(50% + ${HALF_GUTTER}px)` };
		return { left: `calc(50% + ${HALF_GUTTER}px)`, right: '0' };
	}

	/** Where something centred on the spine goes across, given its width */
	function onSpine(itemWidth: number) {
		return columns ? `calc(50% - ${itemWidth / 2}px)` : `${NARROW_SPINE - itemWidth / 2}px`;
	}

	/** The short line from a card's side to its year marker */
	function hookLeft(entry: TimelineEntry) {
		if (!columns) return `${MARKER_WIDTH}px`;
		if (entry.kind === 'work') return `calc(50% - ${HALF_GUTTER}px)`;
		return `calc(50% + ${MARKER_WIDTH / 2}px)`;
	}
</script>

{#snippet card(entry: TimelineEntry)}
	<p class="text-[13px] font-semibold tracking-wider uppercase">
		{kindLabels[entry.kind]} · {formatEntrySpan(entry)}
	</p>
	<h3 class="flex items-center gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em]">
		{#if entry.logo}
			<img src={entry.logo} alt="" class="size-10 shrink-0 object-contain" />
		{/if}
		{#if entry.href}
			<a
				href={entry.href}
				target="_blank"
				rel="noreferrer"
				class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
			>
				{entry.name}
			</a>
		{:else}
			{entry.name}
		{/if}
	</h3>

	{#if entry.roles.length === 1}
		<p class="font-medium">
			{entry.roles[0].title}{#if entry.location}&nbsp;· {entry.location}{/if}
		</p>
	{:else if entry.location}
		<p class="font-medium">{entry.location}</p>
	{/if}

	{#if entry.summary}
		<p class="leading-normal">{entry.summary}</p>
	{/if}

	<!-- More than one role there: each in turn, newest first -->
	{#if entry.roles.length > 1}
		<ol class="mt-2 flex flex-col text-[15px]">
			{#each entry.roles as role (role.title)}
				<li class="flex flex-wrap justify-between gap-x-4 border-t border-current/30 py-2">
					<span class="font-semibold">{role.title}</span>
					<span>{formatSpan(role)}</span>
				</li>
			{/each}
		</ol>
	{/if}
{/snippet}

<SiteShell>
	{#snippet hero()}
		<div class="flex flex-col gap-5 pb-14">
			<h1 class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]">
				Timeline
			</h1>
			<p class="max-w-[60ch] text-lg">
				Where I’ve worked, and the open source I’ve made outside of work along the way.
			</p>
		</div>
	{/snippet}

	{#if columns}
		<div aria-hidden="true" class="mb-8 grid grid-cols-[1fr_6rem_1fr] text-lg font-semibold">
			<span class="text-right">Day jobs</span>
			<span></span>
			<span>After hours</span>
		</div>
	{/if}

	<!-- Jobs down the left of the spine and open source down the right, each side stacking on
	     its own so the two tuck in beside each other. Each card hooks onto the spine at the
	     year it started. Pointing at a card dims everything else and runs a dotted line from
	     behind it up to where it ended. -->
	<div class="relative" style:height="{height}px" bind:clientWidth={width}>
		<span
			aria-hidden="true"
			class="absolute bottom-0 w-0.5 bg-dream-teal"
			style:top="{NOW_Y}px"
			style:left={onSpine(2)}
		></span>

		<!-- Every year without a card starting in it -->
		{#each years as { year, y } (year)}
			<span
				aria-hidden="true"
				class="absolute flex justify-center"
				style:top="{y - 10}px"
				style:left={onSpine(MARKER_WIDTH)}
				style:width="{MARKER_WIDTH}px"
			>
				<span class="bg-dream-navy px-1 text-[13px] leading-5 font-semibold text-dream-teal">
					{year}
				</span>
			</span>
		{/each}

		{#if litLine}
			{@const distance = HALF_GUTTER + LINE_INSET}
			<span
				aria-hidden="true"
				class="absolute z-20 border-l-2 border-dotted border-dream-cream"
				style:left="calc(50% + {(litLine.left ? -distance : distance) - 1}px)"
				style:top="{litLine.top}px"
				style:height="{litLine.bottom - litLine.top}px"
			></span>
			<span
				aria-hidden="true"
				class="absolute z-20 border-t-2 border-dotted border-dream-cream"
				style:left={litLine.left ? `calc(50% - ${distance}px)` : '50%'}
				style:width="{distance}px"
				style:top="{litLine.top - 1}px"
			></span>
			<!-- Where it ended, and when; one still going ends at the Now marker instead -->
			{#if litLine.label}
				<span
					aria-hidden="true"
					class="absolute left-1/2 z-30 -translate-x-1/2 bg-dream-cream px-2 py-1 text-[15px] font-semibold whitespace-nowrap text-dream-navy"
					style:top="{litLine.top - 15}px"
				>
					{litLine.label}
				</span>
			{/if}
		{/if}

		<!-- Game jam games, down the top of the After hours column, joined by a dotted trail.
		     Pointing at one shows what it's about and how it placed in its jam. -->
		<div
			class="absolute top-0 z-40"
			style:left={columns ? `calc(50% + ${HALF_GUTTER}px)` : `${NARROW_CARDS_LEFT}px`}
			style:right="0"
			style:height="{CARDS_TOP}px"
		>
			<svg aria-hidden="true" class="absolute inset-0 size-full overflow-visible">
				{#each gameRows.slice(1) as row, i (row.game.name)}
					<line
						x1={gameRows[i].centre.x}
						y1={gameRows[i].centre.y}
						x2={row.centre.x}
						y2={row.centre.y}
						class={['stroke-dream-teal', FADE, focused && 'opacity-30']}
						stroke-width="1.5"
						stroke-dasharray="2 4"
					/>
				{/each}
			</svg>

			<ul aria-label="Games made for game jams">
				{#each gameRows as { game, x, y } (game.name)}
					<!-- The one pointed at goes in front, so its popover covers the rows below -->
					<li
						class={['absolute right-0', focused === game.name && 'z-10']}
						style:left="{x}px"
						style:top="{y}px"
						onpointerenter={() => (focused = game.name)}
						onpointerleave={() => focused === game.name && (focused = undefined)}
						onfocusin={() => (focused = game.name)}
						onfocusout={(event) => leaveGame(event, game.name)}
					>
						<a
							href={game.href}
							target="_blank"
							rel="noreferrer"
							class={[
								'group flex items-center gap-2.5 outline-dream-cream focus-visible:outline-2',
								FADE,
								gameClasses[gameEmphasis(game.name)]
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
								, for {game.jam.name}{#if game.rank}: placed {ordinal(game.rank.overall)} of {game
										.rank.of}{/if}
							</span>
						</a>

						<!-- What it's about and how it placed, under its title -->
						{#if focused === game.name}
							<div
								class="absolute left-8 flex w-80 max-w-[calc(100%-2rem)] flex-col gap-1.5 border-2 border-dream-navy bg-dream-cream px-4 py-3 text-dream-navy shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
								style:top="{GAME_ROW - 2}px"
							>
								<p class="leading-snug">{game.blurb}</p>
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

		<ol>
			{#each entries as entry, i (entry.name)}
				<li>
					<article
						class={[
							'absolute flex flex-col gap-1.5 border-2 px-5 py-4 text-dream-navy sm:px-6 sm:py-5',
							cardClasses[entry.kind],
							FADE,
							cardEmphasis[emphasis(entry)]
						]}
						style:top="{tops[i]}px"
						style:left={cardStyle(entry).left}
						style:right={cardStyle(entry).right}
						bind:offsetHeight={heights[entry.name]}
						onpointerenter={() => focus(entry)}
						onpointerleave={() => blur(entry)}
						onfocusin={() => focus(entry)}
						onfocusout={() => blur(entry)}
					>
						{@render card(entry)}
					</article>

					<!-- Hooked onto the spine at the year it started -->
					<span
						aria-hidden="true"
						class={['absolute h-0.5 w-5', FADE, markEmphasis[emphasis(entry)]]}
						style:top="{tops[i] + MARKER_MIDDLE - 1}px"
						style:left={hookLeft(entry)}
					></span>
					<span
						aria-hidden="true"
						class={[
							'absolute z-10 border-2 py-1 text-center text-[15px] font-semibold',
							FADE,
							markerEmphasis[emphasis(entry)]
						]}
						style:top="{tops[i] + MARKER_MIDDLE - 16}px"
						style:left={onSpine(MARKER_WIDTH)}
						style:width="{MARKER_WIDTH}px"
					>
						{entrySpan(entry).start.slice(0, 4)}
					</span>
				</li>
			{/each}
		</ol>

		<!-- In front of everything, even a lit line, which ends under it -->
		<span
			aria-hidden="true"
			class={[
				'absolute z-30 border-2 py-1 text-center text-[15px] font-semibold',
				FADE,
				nowEmphasis[nowState]
			]}
			style:top="{NOW_Y - 16}px"
			style:left={onSpine(MARKER_WIDTH)}
			style:width="{MARKER_WIDTH}px"
		>
			Now
		</span>
	</div>
</SiteShell>
