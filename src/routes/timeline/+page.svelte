<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		contributions,
		entrySpan,
		formatContribution,
		formatEntrySpan,
		formatMonth,
		formatSpan,
		interlock,
		monthIndex,
		positionOnSpine,
		type Month,
		sortTimeline,
		spreadYears,
		yearsBetween,
		timeline,
		type Contribution,
		type TimelineEntry
	} from '#lib/timeline.js';
	import { games as allGames, type Game } from '#lib/games.js';
	import { editing, type List } from './editing.svelte.js';

	let { data } = $props();

	/** What's in the files */
	const files = { timeline, contributions, games: allGames };

	/** Only on the dev server: editing the timeline right on it */
	const editor = import.meta.env.DEV ? import('./TimelineEditor.svelte') : undefined;

	/** While it's being edited, the timeline shows the edits as they're made */
	let source = $derived((editing.on && editing.shown) || files);
	/** The Markdown renderer, while editing, for summaries as they're typed */
	let render = $derived(editing.on ? editing.markdown : undefined);

	/** How Markdown in a summary is styled: its links like the rest, and room between paragraphs */
	const MARKDOWN =
		'[&_a]:underline [&_a]:decoration-current/40 [&_a]:decoration-2 [&_a]:underline-offset-4 hover:[&_a]:decoration-current [&_code]:text-[0.9em] [&_ol]:list-decimal [&_ol]:pl-5 [&_p+*]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul+*]:mt-2 [&_ol+*]:mt-2';

	/** The jam games that go on the timeline, newest first, wherever they are in the list */
	let games = $derived(
		source.games.filter((game) => !game.hidden).toSorted((a, b) => b.month.localeCompare(a.month))
	);

	/** Newest first, the order they're read in down the page */
	let entries = $derived(sortTimeline(source.timeline));

	type Playlist = (typeof data.playlists)[number];

	/**
	 * Down the page in order: each card, and each smaller contribution and year's playlist as a
	 * line of its own on the After hours side, newest first (in that order in the same month)
	 */
	type Slot =
		| { type: 'card'; name: string; start: Month; entry: TimelineEntry }
		| { type: 'contribution'; name: string; start: Month; contribution: Contribution }
		| { type: 'playlist'; name: string; start: Month; playlist: Playlist };

	let slots: Slot[] = $derived(
		[
			...entries.map((entry) => ({
				type: 'card' as const,
				name: entry.name,
				start: entrySpan(entry).start,
				entry
			})),
			...source.contributions.map((contribution) => ({
				type: 'contribution' as const,
				name: contribution.name,
				start: contribution.start,
				contribution
			})),
			...data.playlists.map((playlist) => ({
				type: 'playlist' as const,
				name: `Playlist ${playlist.year}`,
				start: playlistMonth(playlist),
				playlist
			}))
		].sort((a, b) => monthIndex(b.start) - monthIndex(a.start))
	);

	/**
	 * A playlist goes where its year starts, at the bottom of it, so it's level with its year
	 * on the spine. The games are all above it though, so it's no newer than the oldest of
	 * them, to keep the spine in order.
	 */
	function playlistMonth({ year }: Playlist): Month {
		const january: Month = `${Number(year)}-01`;
		const newest = games.at(-1)?.month ?? data.now;
		return monthIndex(january) < monthIndex(newest) ? january : newest;
	}

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source',
		music: 'Music'
	};

	/** Jobs are mint cards; everything after hours is cream */
	const cardClasses = {
		work: 'border-dream-mint bg-dream-mint',
		'open-source': 'border-dream-cream bg-dream-cream',
		music: 'border-dream-cream bg-dream-cream'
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
	/** A contribution's line, between the cards */
	const CONTRIBUTION_ROW = 40;
	/** A playlist's, with its cover */
	const PLAYLIST_ROW = 56;
	const COVER = 44;
	/** Where the first card starts, below the games */
	let CARDS_TOP = $derived(GAMES_TOP + games.length * GAME_ROW + 24);
	/** Each year label on the spine between two cards adds this much space between them */
	const YEAR_ROOM = 72;
	/** Where one year gives way to the next, so a quiet year still has some space to itself */
	const YEAR_GAP = 48;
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
		const linkLines = entry.links ? 1 : 0;
		return 144 + summaryLines * 24 + roleLines * 37 + linkLines * 30;
	}

	function slotHeight(slot: Slot) {
		if (slot.type === 'card') return cardHeight(slot.entry);
		return slot.type === 'playlist' ? PLAYLIST_ROW : CONTRIBUTION_ROW;
	}

	/** Where across a slot's middle is from its top: a card's start marker, or a line's middle */
	function slotMiddle(slot: Slot) {
		return slot.type === 'card' ? MARKER_MIDDLE : slotHeight(slot) / 2;
	}

	/** The years a card starts in, which its own marker shows on the spine */
	let startYears = $derived(new Set(entries.map((entry) => entrySpan(entry).start.slice(0, 4))));

	/** The years labelled level with their playlist, having no card to mark them */
	let playlistYears = $derived(
		slots.flatMap((slot, i) => {
			if (slot.type !== 'playlist') return [];
			const { year } = slot.playlist;
			if (startYears.has(year) || slot.start !== `${year}-01`) return [];
			return [{ year, i }];
		})
	);

	/** Every year with a place of its own on the spine */
	let placedYears = $derived(new Set([...startYears, ...playlistYears.map(({ year }) => year)]));

	/** Extra space above each slot: for the years between it and the one before, if it's an older one */
	let rooms = $derived(
		slots.map((slot, i) => {
			const newer = i === 0 ? (games.at(-1)?.month ?? data.now) : slots[i - 1].start;
			if (newer.slice(0, 4) === slot.start.slice(0, 4)) return 0;
			return YEAR_GAP + yearsBetween(newer, slot.start, placedYears).length * YEAR_ROOM;
		})
	);

	let tops = $derived(
		interlock(
			slots.map((slot, i) => ({
				side: columns && (slot.type !== 'card' || slot.entry.kind !== 'work') ? 1 : 0,
				height: slotHeight(slot),
				room: rooms[i]
			})),
			{ start: CARDS_TOP, gap: CARD_GAP, step: CARD_STEP }
		)
	);

	let height = $derived(Math.max(...slots.map((slot, i) => tops[i] + slotHeight(slot))));

	/** Now at the top, then each game, card and contribution, down the spine */
	let points = $derived([
		{ month: data.now, y: NOW_Y },
		...games.map((game, i) => ({ month: game.month, y: GAMES_TOP + (i + 0.5) * GAME_ROW })),
		...slots.map((slot, i) => ({ month: slot.start, y: tops[i] + slotMiddle(slot) }))
	]);

	/** Every year without a card: level with its playlist, or evenly between the points around it */
	let years = $derived([
		...spreadYears(points, placedYears),
		...playlistYears.map(({ year, i }) => ({
			year,
			month: slots[i].start,
			y: tops[i] + slotMiddle(slots[i])
		}))
	]);

	/** All of them, for placing the ends between */
	let markers = $derived(
		[...points, ...years]
			.map(({ month, y }) => ({ month: monthIndex(month), y }))
			.sort((a, b) => a.y - b.y)
	);

	/**
	 * The name of the card being pointed at or tabbed into. By name, as `$state` would wrap an
	 * entry in a proxy that's never `===` it.
	 */
	let hovered = $state<string>();
	/** While editing, the item open in the editor */
	let picked = $derived(editing.on ? editing.item?.name : undefined);
	/**
	 * What stands out while everything else dims: what's pointed at, or else what's being
	 * edited, so its popover stays open to see the edits in
	 */
	let focused = $derived(hovered ?? picked);

	/** While editing, clicking something opens it in the editor, rather than its link */
	function pick(event: MouseEvent, list: List, name: string) {
		if (!editing.on) return;
		event.preventDefault();
		event.stopPropagation();
		editing.select(list, name);
	}

	/** Each card's summary, rendered as it's typed while editing */
	function summary(entry: TimelineEntry) {
		if (!render) return data.summaries[entry.name];
		return entry.summary && render.markdown(entry.summary);
	}

	/** A contribution's summary, as HTML for its popover and as text for a screen reader */
	function contributionSummary(contribution: Contribution) {
		if (!render) return data.contributionSummaries[contribution.name];
		return {
			html: render.inlineMarkdown(contribution.summary),
			text: render.plainMarkdown(contribution.summary)
		};
	}

	function gameBlurb(game: Game) {
		if (!render) return data.gameBlurbs[game.name];
		return render.inlineMarkdown(game.blurb);
	}

	type Emphasis = 'rest' | 'lit' | 'dim';

	function emphasis(entry: TimelineEntry): Emphasis {
		if (!focused) return 'rest';
		return focused === entry.name ? 'lit' : 'dim';
	}

	function focus(entry: TimelineEntry) {
		hovered = entry.name;
	}

	function blur(entry: TimelineEntry) {
		if (hovered === entry.name) hovered = undefined;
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
		if (entry.milestone || entrySpan(entry).end) return 'dim';
		return 'lit';
	});

	const nowEmphasis: Record<Emphasis, string> = {
		rest: 'border-dream-cream bg-dream-cream text-dream-navy',
		lit: 'border-dream-cream bg-dream-cream text-dream-navy outline-2 outline-offset-2 outline-dream-cream',
		dim: 'border-dream-teal bg-dream-navy text-dream-cream/40'
	};

	/** One end of a lit line: where it meets the spine, and where it runs up or down to beside it */
	type LineEnd = {
		y: number;
		to: number;
		/** How far from the spine it runs along to */
		reach: number;
		label?: string;
	};

	/**
	 * What's lit, lined up with the time it covers. A card's finishing line goes from behind its
	 * top up its column to where it ended (or up to Now, if it hasn't), then into the spine. A
	 * playlist's goes from its cover to the beginning and the end of its year. In
	 * front of the cards it passes, so it can be followed all the way. Only with a column each
	 * side; on a phone the cards are one column, with no room beside them for it.
	 */
	let litLine = $derived.by((): { left: boolean; ends: LineEnd[] } | undefined => {
		const i = slots.findIndex((slot) => slot.type !== 'contribution' && slot.name === focused);
		const slot = slots[i];
		if (!columns || !slot) return undefined;
		if (slot.type === 'playlist') return { left: false, ends: yearEnds(slot.playlist, tops[i]) };
		// A one-off happened at its start, so has nowhere to run to
		if (slot.type !== 'card' || slot.entry.milestone) return undefined;

		const { entry } = slot;
		const { end } = entrySpan(entry);
		return {
			left: entry.kind === 'work',
			ends: [
				{
					y: end ? positionOnSpine(markers, monthIndex(end)) : NOW_Y,
					// Starts a little inside the card, so it comes out from behind its top edge
					to: tops[i] + 10,
					reach: HALF_GUTTER + LINE_INSET,
					label: end && `Ended ${formatMonth(end)}`
				}
			]
		};
	});

	/**
	 * The end and the beginning of a playlist's year. It's at the beginning itself, so that goes
	 * straight across from its cover, and the end goes up from the top of it.
	 */
	function yearEnds({ year }: Playlist, rowTop: number): LineEnd[] {
		const end = positionOnSpine(markers, monthIndex(`${Number(year)}-12`));
		// Clear of the next year's playlist, when that's right above
		const above = slots.findLastIndex((slot, i) => slot.type === 'playlist' && tops[i] < rowTop);
		const y = above === -1 ? end : Math.max(end, tops[above] + PLAYLIST_ROW);
		const middle = rowTop + PLAYLIST_ROW / 2;
		return [
			{
				y,
				to: rowTop + (PLAYLIST_ROW - COVER) / 2,
				reach: HALF_GUTTER + COVER / 2,
				// A year that's still going runs up to Now, which labels it
				label: y === NOW_Y ? undefined : `Dec ${year}`
			},
			{ y: middle, to: middle, reach: HALF_GUTTER, label: `Jan ${year}` }
		];
	}

	/**
	 * Each jam game, a row each down the top of the After hours column: a controller with its
	 * title beside it. Each wanders out a little from the column's edge, by the golden ratio so
	 * neighbours don't line up, and a dotted trail joins them in order.
	 */
	let gameRows = $derived(
		games.map((game, i) => {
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
		})
	);

	/** The names of the games, contributions and playlists, which are lines rather than cards */
	let lineNames = $derived(
		new Set([...games, ...slots.filter(({ type }) => type !== 'card')].map(({ name }) => name))
	);

	/** A line stands out while it's pointed at, and dims while a card is */
	function lineEmphasis(name: string): Emphasis {
		if (!focused) return 'rest';
		if (!lineNames.has(focused)) return 'dim';
		return focused === name ? 'lit' : 'rest';
	}

	const lineClasses: Record<Emphasis, string> = {
		rest: 'text-dream-cream',
		lit: 'text-dream-mint',
		dim: 'text-dream-cream opacity-30'
	};

	/** Leaving a line, unless it's for its popover's link, which is in the line too */
	function leaveLine(event: FocusEvent, name: string) {
		const row = event.currentTarget as HTMLElement;
		if (row.contains(event.relatedTarget as Node | null)) return;
		if (hovered === name) hovered = undefined;
	}

	/** "1st", "2nd", "3rd", "4th", … "11th", "12th", "13th", … "21st" */
	function ordinal(place: number) {
		const suffixes: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
		return `${place}${suffixes[new Intl.PluralRules('en', { type: 'ordinal' }).select(place)]}`;
	}

	/** Where a card goes across: its side of the spine, or the one column */
	function cardStyle(entry: Pick<TimelineEntry, 'kind'>) {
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

	{@const html = summary(entry)}
	{#if html}
		<div class={['leading-normal', MARKDOWN]}>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
			{@html html}
		</div>
	{/if}

	{#if entry.links}
		<p class="flex flex-wrap gap-x-4 font-medium">
			{#each entry.links as link, i (i)}
				<a
					href={link.href}
					target="_blank"
					rel="noreferrer"
					class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
				>
					{link.label}
				</a>
			{/each}
		</p>
	{/if}

	<!-- More than one role there: each in turn, newest first -->
	{#if entry.roles.length > 1}
		<ol class="mt-2 flex flex-col text-[15px]">
			{#each entry.roles as role, i (i)}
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

		<!-- Every year without a card starting in it, level with its playlist if it has one -->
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
			{#each litLine.ends as { y, to, reach, label }, i (i)}
				<span
					aria-hidden="true"
					class="absolute z-20 border-l-2 border-dotted border-dream-cream"
					style:left="calc(50% + {(litLine.left ? -reach : reach) - 1}px)"
					style:top="{Math.min(y, to)}px"
					style:height="{Math.abs(to - y)}px"
				></span>
				<span
					aria-hidden="true"
					class="absolute z-20 border-t-2 border-dotted border-dream-cream"
					style:left={litLine.left ? `calc(50% - ${reach}px)` : '50%'}
					style:width="{reach}px"
					style:top="{y - 1}px"
				></span>
				<!-- When it is; one still going ends at the Now marker instead -->
				{#if label}
					<span
						aria-hidden="true"
						class="absolute left-1/2 z-30 -translate-x-1/2 bg-dream-cream px-2 py-1 text-[15px] font-semibold whitespace-nowrap text-dream-navy"
						style:top="{y - 15}px"
					>
						{label}
					</span>
				{/if}
			{/each}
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
						onpointerenter={() => (hovered = game.name)}
						onpointerleave={() => hovered === game.name && (hovered = undefined)}
						onfocusin={() => (hovered = game.name)}
						onfocusout={(event) => leaveLine(event, game.name)}
						onclickcapture={(event) => pick(event, 'games', game.name)}
					>
						<a
							href={game.href}
							target="_blank"
							rel="noreferrer"
							class={[
								'group flex items-center gap-2.5 outline-dream-cream focus-visible:outline-2',
								FADE,
								lineClasses[lineEmphasis(game.name)]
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
								<p class={['leading-snug', MARKDOWN]}>
									<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
									{@html gameBlurb(game)}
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

		<ol>
			{#each slots as slot, i (`${slot.type}:${slot.name}`)}
				{#if slot.type === 'card'}
					{@const entry = slot.entry}
					<li>
						<article
							class={[
								'absolute flex flex-col gap-1.5 border-2 px-5 py-4 text-dream-navy sm:px-6 sm:py-5',
								cardClasses[entry.kind],
								FADE,
								cardEmphasis[emphasis(entry)],
								editing.on && 'cursor-pointer'
							]}
							style:top="{tops[i]}px"
							style:left={cardStyle(entry).left}
							style:right={cardStyle(entry).right}
							bind:offsetHeight={heights[entry.name]}
							onpointerenter={() => focus(entry)}
							onpointerleave={() => blur(entry)}
							onfocusin={() => focus(entry)}
							onfocusout={() => blur(entry)}
							onclickcapture={(event) => pick(event, 'timeline', entry.name)}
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
				{:else if slot.type === 'playlist'}
					{@const { year, title, image, permalink } = slot.playlist}
					<!-- The year's playlist: a line with its cover -->
					<li
						class="absolute"
						style:top="{tops[i]}px"
						style:left={cardStyle({ kind: 'music' }).left}
						style:right="0"
						onpointerenter={() => (hovered = slot.name)}
						onpointerleave={() => hovered === slot.name && (hovered = undefined)}
						onfocusin={() => (hovered = slot.name)}
						onfocusout={(event) => leaveLine(event, slot.name)}
					>
						<a
							href={permalink}
							class={[
								'group flex items-center gap-3 outline-dream-cream focus-visible:outline-2',
								FADE,
								lineClasses[lineEmphasis(slot.name)]
							]}
							style:height="{PLAYLIST_ROW}px"
						>
							<img
								src={image}
								alt=""
								width={COVER}
								height={COVER}
								loading="lazy"
								class="size-11 shrink-0 object-cover transition-transform duration-150 group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none"
							/>
							<!-- Its year goes under its title where there's no room beside it -->
							<span
								class={[
									'flex min-w-0',
									columns ? 'items-center gap-2.5' : 'flex-col leading-tight'
								]}
							>
								<span class="truncate text-lg font-medium">{title}</span>
								<span class="shrink-0 text-[15px] opacity-70">{year} playlist</span>
							</span>
						</a>
					</li>
				{:else}
					{@const contribution = slot.contribution}
					<!-- A smaller contribution: a line with a GitHub mark, saying what it was when pointed at -->
					<li
						class={['absolute', focused === contribution.name && 'z-40']}
						style:top="{tops[i]}px"
						style:left={cardStyle({ kind: 'open-source' }).left}
						style:right="0"
						onpointerenter={() => (hovered = contribution.name)}
						onpointerleave={() => hovered === contribution.name && (hovered = undefined)}
						onfocusin={() => (hovered = contribution.name)}
						onfocusout={(event) => leaveLine(event, contribution.name)}
						onclickcapture={(event) => pick(event, 'contributions', contribution.name)}
					>
						<a
							href={contribution.href}
							target="_blank"
							rel="noreferrer"
							class={[
								'group flex items-center gap-2.5 outline-dream-cream focus-visible:outline-2',
								FADE,
								lineClasses[lineEmphasis(contribution.name)]
							]}
							style:height="{CONTRIBUTION_ROW}px"
						>
							<svg
								viewBox="0 0 16 16"
								class="shrink-0 transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 motion-reduce:transition-none"
								style:width="{GAME_ICON - 2}px"
								style:height="{GAME_ICON - 2}px"
								aria-hidden="true"
							>
								<path
									fill="currentColor"
									d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
								/>
							</svg>
							<span class="truncate text-lg font-medium">{contribution.name}</span>
							<span class="shrink-0 text-[15px] opacity-70">
								{formatContribution(contribution)}
							</span>
							<span class="sr-only">: {contributionSummary(contribution).text}</span>
						</a>

						{#if focused === contribution.name}
							<p
								aria-hidden="true"
								class="{MARKDOWN} absolute left-8 w-80 max-w-[calc(100%-2rem)] border-2 border-dream-navy bg-dream-cream px-4 py-3 leading-snug text-dream-navy shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
								style:top="{CONTRIBUTION_ROW - 2}px"
							>
								<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
								{@html contributionSummary(contribution).html}
							</p>
						{/if}
					</li>
				{/if}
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

{#if editor}
	{#await editor then { default: TimelineEditor }}
		<TimelineEditor {files} />
	{/await}
{/if}
