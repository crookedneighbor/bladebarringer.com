<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		contributions,
		entrySpan,
		formatContribution,
		formatEntrySpan,
		formatMonth,
		formatSpan,
		hasLanded,
		layoutSpans,
		monthIndex,
		positionOnSpine,
		type Month,
		sortTimeline,
		stackRows,
		timeline,
		type Contribution,
		type SpineItem,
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
		'side-project': 'Side project',
		music: 'Music'
	};

	const CARD = 'flex flex-col gap-1.5 border-2 px-5 py-4 text-dream-navy sm:px-6 sm:py-5';

	/** Jobs are mint cards; everything after hours is cream */
	const cardClasses = {
		work: 'border-dream-mint bg-dream-mint',
		'open-source': 'border-dream-cream bg-dream-cream',
		'side-project': 'border-dream-cream bg-dream-cream',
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
	/** At least this for each month down the spine, so a quiet year still has some space to itself */
	const PER_MONTH = 10;
	/** Between two cards on the same side, and two jobs, which are often in the same month */
	const CARD_GAP = 20;
	const JOB_GAP = 12;
	/** How far a year's label has to be from the Now marker, and half its own height */
	const NOW_CLEAR = 30;
	const HALF_LABEL = 10;
	/** How far below the top of the window a job's card sticks, and the first project's bar */
	const STICK = 24;
	const BAR_STICK = 12;
	/** A project's bar, and the space between two that are stuck */
	const BAR = 44;
	const BAR_GAP = 6;
	/** Between a project's line and its card, or the line of another going at the same time */
	const LANE = 8;
	/** How near a project's bar gets to where it started before it drops there, leaving time to read it */
	const NEAR = 300;
	/** A project going for at least this many months gets a bar */
	const LONG = 12;
	/** Each side of the spine, between it and the cards; the years sit in it */
	const HALF_GUTTER = 48;
	/** The Now marker's width, and how far down from its top a card hooks onto the spine */
	const MARKER_WIDTH = 56;
	const CARD_MIDDLE = 29;
	/** Narrow, the spine runs down the left with the cards to its right */
	const NARROW_SPINE = MARKER_WIDTH / 2;
	const NARROW_CARDS_LEFT = NARROW_SPINE + HALF_GUTTER;
	/** How far from the spine a lit line's label can get to its card, to be clear of its outline */
	const LABEL_REACH = 38;
	/** How far into a card's column its finishing line runs */
	const LINE_INSET = 32;
	/** From this wide, jobs go left of the spine and open source right; narrower, one column */
	const COLUMNS_FROM = 640;

	/**
	 * Measured once the page is up. Until then it's laid out as wide as the page gets, and the
	 * styles at the bottom make that one column on a phone.
	 */
	let measuredWidth = $state<number>();
	let width = $derived(measuredWidth ?? 1100);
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

	/** How far down from its top a slot meets the spine */
	function slotMiddle(slot: Slot) {
		return slot.type === 'card' ? CARD_MIDDLE : slotHeight(slot) / 2;
	}

	let gamePoints = $derived(
		games.map((game, i) => ({ month: game.month, y: GAMES_TOP + (i + 0.5) * GAME_ROW }))
	);

	/** How a slot goes down the spine. On a phone, everything's in one column where it started. */
	function spineKind(slot: Slot): SpineItem['kind'] {
		if (!columns || slot.type !== 'card' || slot.entry.milestone) return 'point';
		if (slot.entry.kind === 'work') return 'track';
		const { start, end = data.now } = entrySpan(slot.entry);
		return monthIndex(end) - monthIndex(start) >= LONG ? 'bar' : 'point';
	}

	/**
	 * Each job from its end down to its start, a long project's bar and card at either end, and
	 * the years between them all
	 */
	let layout = $derived(
		layoutSpans(
			slots.map((slot) => {
				const kind = spineKind(slot);
				return {
					kind,
					side: columns && slot.type === 'card' && slot.entry.kind === 'work' ? 0 : 1,
					start: slot.start,
					end: slot.type === 'card' ? entrySpan(slot.entry).end : undefined,
					height: slotHeight(slot),
					// A job's card has its top where it ended, and its bottom where it started
					middle: kind === 'track' ? 0 : slotMiddle(slot)
				};
			}),
			{
				now: { month: data.now, y: NOW_Y },
				fixed: gamePoints,
				start: CARDS_TOP,
				gaps: [JOB_GAP, CARD_GAP],
				perMonth: PER_MONTH,
				bar: BAR,
				clear: NOW_CLEAR
			}
		)
	);
	let placed = $derived(layout.placed);

	let years = $derived(layout.years);

	let height = $derived(
		Math.max(...placed.map(({ bottom }) => bottom), ...years.map(({ y }) => y + HALF_LABEL))
	);

	let spine = $state<HTMLElement>();
	/** How far down the timeline the top of the window is, and the furthest it can get */
	let scrolled = $state(-Infinity);
	let lastScroll = $state(Infinity);

	function measureScroll() {
		if (!spine) return;
		scrolled = -spine.getBoundingClientRect().top;
		const { scrollHeight, clientHeight } = document.documentElement;
		lastScroll = scrolled + scrollHeight - clientHeight - window.scrollY;
	}

	// To begin with, and whenever the page gets longer or shorter
	$effect(() => {
		void height;
		measureScroll();
	});

	/**
	 * The long projects, by name. Each is a slim bar that sticks to the top of the window from
	 * where the project ended, stacked with any others going at the time. Once it's near
	 * where the project started, it drops down to there and opens into its card.
	 */
	let bars = $derived.by(() => {
		const spans = slots
			.flatMap((slot, i) => {
				const { top: start, end } = placed[i];
				if (spineKind(slot) !== 'bar' || end === undefined) return [];
				return [{ name: slot.name, top: end - BAR / 2, bottom: start - BAR_GAP, start }];
			})
			.sort((a, b) => a.top - b.top);
		const rows = stackRows(spans);
		return new Map(spans.map((span, i) => [span.name, { ...span, row: rows[i] }]));
	});

	type Bar = NonNullable<ReturnType<typeof bars.get>>;

	/** How far below the top of the window a bar sticks */
	function stickAt({ row }: Bar) {
		return BAR_STICK + row * (BAR + BAR_GAP);
	}

	function isLanded(bar: Bar) {
		const at = { start: bar.start, stick: stickAt(bar) };
		return hasLanded(at, { scrolled, last: lastScroll, near: NEAR });
	}

	/** How far from the spine a project's line goes down, in a lane of its own beside the cards */
	function laneAt({ row }: Bar) {
		return HALF_GUTTER - LANE * (row + 1);
	}

	/** Moves a project between its bar and where it lands, rather than having it vanish from one */
	function drop(name: string): Attachment<HTMLElement> {
		return (node) => {
			let was: boolean | undefined;
			$effect(() => {
				const bar = bars.get(name);
				// Not as the page loads, when it's only finding out how far down it is
				if (!bar || !Number.isFinite(scrolled)) return;
				const landed = isLanded(bar);
				const moved = was !== undefined && was !== landed;
				was = landed;
				if (!moved || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

				const stuck = scrolled + stickAt(bar);
				const riding = Math.min(Math.max(stuck, bar.top), bar.start);
				const from = landed ? riding - bar.start : bar.start - riding;
				const timing = { duration: DROP, easing: 'ease-in-out' };
				// Added to any that's still going, so turning back partway doesn't make it jump
				node.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], {
					...timing,
					composite: 'add'
				});
				// In front of what it passes
				node.animate([{ zIndex: 50 }, { zIndex: 50 }], timing);
			});
		};
	}

	/** Everything that's on the spine, for placing the dates between */
	let markers = $derived(
		[{ month: data.now, y: NOW_Y }, ...gamePoints, ...years, ...layout.points]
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

	/** A finger leaves as soon as it's lifted, so a tapped bar stays open until a tap elsewhere */
	function leaveBar(event: PointerEvent, entry: TimelineEntry) {
		if (event.pointerType !== 'touch') blur(entry);
	}

	function tapAway(event: PointerEvent) {
		if (event.pointerType !== 'touch') return;
		if (!(event.target as Element).closest('article')) hovered = undefined;
	}

	/** How long a project takes to drop to where it started, in ms */
	const DROP = 350;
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

	/** Dimmed by its colors, not see-through, as things scroll by behind it */
	const barEmphasis: Record<Emphasis, string> = {
		rest: 'border-dream-cream text-dream-cream',
		lit: 'border-dream-mint text-dream-mint',
		dim: 'border-dream-teal text-dream-cream/40'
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
	 * What's lit, lined up with the time it covers. A job or a long project has its own line, so
	 * only needs its start and end marked. A shorter project's goes from behind its card's top up
	 * its column to where it ended, then into the spine. A playlist's goes from its cover to the
	 * beginning and the end of its year. In front of the cards it passes, so it can be followed
	 * all the way. Only with a column each side; on a phone the cards are one column, with no
	 * room beside them for it.
	 */
	let litLine = $derived.by((): { left: boolean; ends: LineEnd[] } | undefined => {
		const i = slots.findIndex((slot) => slot.type !== 'contribution' && slot.name === focused);
		const slot = slots[i];
		if (!columns || !slot) return undefined;
		if (slot.type === 'playlist')
			return { left: false, ends: yearEnds(slot.playlist, placed[i].top) };
		if (slot.type !== 'card') return undefined;

		const { entry } = slot;
		const left = entry.kind === 'work';
		const { start, end } = entrySpan(entry);
		const from = placed[i].start;
		const started = { y: from, to: from, reach: HALF_GUTTER };
		// A one-off happened at its start, so has nowhere to run to
		if (entry.milestone) return { left, ends: [{ ...started, label: formatMonth(start) }] };

		const y = placed[i].end ?? (end ? positionOnSpine(markers, monthIndex(end)) : NOW_Y);
		const ended = { y, label: end && `Ended ${formatMonth(end)}` };
		const bar = bars.get(entry.name);
		// One with a line of its own only needs its ends marked
		if (left || bar) {
			const reach = bar ? laneAt(bar) : HALF_GUTTER;
			const ends = [
				{ ...started, reach, label: `Started ${formatMonth(start)}` },
				{ ...ended, to: y, reach }
			];
			return { left, ends };
		}
		// Starts a little inside the card, so it comes out from behind its top edge
		const to = placed[i].top + 10;
		return {
			left,
			ends: [
				{ ...started, label: `Started ${formatMonth(start)}` },
				{ ...ended, to, reach: HALF_GUTTER + LINE_INSET }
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
		const above = slots.findLastIndex(
			(slot, i) => slot.type === 'playlist' && placed[i].top < rowTop
		);
		const y = above === -1 ? end : Math.max(end, placed[above].top + PLAYLIST_ROW);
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

	/** Where the line between a card and the spine goes across, as wide as the gap between them */
	function hookLeft(entry: TimelineEntry) {
		if (!columns) return `${NARROW_SPINE}px`;
		return entry.kind === 'work' ? `calc(50% - ${HALF_GUTTER}px)` : '50%';
	}
</script>

<svelte:window onscroll={measureScroll} onresize={measureScroll} onpointerdown={tapAway} />

<!-- A long project: a bar on its way down to where it started, then its card. Pointing at the
     bar opens the card early, over whatever's below it. -->
{#snippet project(entry: TimelineEntry, bar: Bar)}
	{@const landed = isLanded(bar)}
	{@const open = landed || focused === entry.name}
	<!-- From where it ended down to where it started. While it's a bar it's in front of everything,
	     which all scrolls by behind it. -->
	<div
		class={['place pointer-events-none absolute right-0', !landed && (open ? 'z-[52]' : 'z-50')]}
		style:top="{bar.top}px"
		style:height="{bar.start + BAR - bar.top}px"
		style:left={cardStyle(entry).left}
		{@attach drop(entry.name)}
	>
		<!-- Always a bar's height, so it stays put as the card opens out of the bottom of it -->
		<div
			class={['place', landed ? 'absolute inset-x-0 bottom-0' : 'sticky']}
			style:top={landed ? undefined : `${stickAt(bar)}px`}
			style:height="{BAR}px"
		>
			<!-- Joins it to its line, wherever it is along it -->
			<span
				aria-hidden="true"
				class={['extra absolute right-full h-0.5', FADE, markEmphasis[emphasis(entry)]]}
				style:top="{(landed ? CARD_MIDDLE : BAR / 2) - 1}px"
				style:width="{HALF_GUTTER - laneAt(bar)}px"
			></span>
			<article
				class={[
					'pointer-events-auto absolute inset-x-0 top-0 overflow-clip transition-[height,opacity] duration-200 motion-reduce:transition-none',
					open && cardEmphasis[emphasis(entry)],
					editing.on && 'cursor-pointer'
				]}
				style:height="{open ? cardHeight(entry) : BAR}px"
				style:box-shadow={landed
					? undefined
					: // Hides what's going by in the gap above it
						`0 -${bar.row === 0 ? BAR_STICK : BAR_GAP}px var(--color-dream-navy)`}
				onpointerenter={() => focus(entry)}
				onpointerleave={(event) => leaveBar(event, entry)}
				onfocusin={() => focus(entry)}
				onfocusout={() => blur(entry)}
				onclickcapture={(event) => pick(event, 'timeline', entry.name)}
			>
				<div class={[CARD, cardClasses[entry.kind]]} bind:offsetHeight={heights[entry.name]}>
					{@render card(entry)}
				</div>
				<!-- Covers the top of the card until it's open. The card says all this, so it's only for
				     show. -->
				<div
					aria-hidden="true"
					class={[
						'extra absolute inset-x-0 top-0 flex items-center gap-3 border-2 bg-dream-navy px-3',
						FADE,
						barEmphasis[emphasis(entry)],
						open && 'pointer-events-none opacity-0'
					]}
					style:height="{BAR}px"
				>
					{#if entry.logo}
						<span class="grid size-7 shrink-0 place-items-center bg-dream-cream">
							<img src={entry.logo} alt="" class="size-6 object-contain" />
						</span>
					{/if}
					<span class="truncate text-lg font-medium">{entry.name}</span>
					<span class="ml-auto shrink-0 text-[15px] opacity-70">{formatEntrySpan(entry)}</span>
				</div>
			</article>
		</div>
	</div>
{/snippet}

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
				Where I’ve worked, and what I’ve made outside of work along the way.
			</p>
		</div>
	{/snippet}

	<div class={{ unmeasured: measuredWidth === undefined }}>
		{#if columns}
			<div
				aria-hidden="true"
				class="extra mb-8 grid grid-cols-[1fr_6rem_1fr] text-lg font-semibold"
			>
				<span class="text-right">Day jobs</span>
				<span></span>
				<span>After hours</span>
			</div>
		{/if}

		<!-- Jobs down the left of the spine and open source down the right. Each card hooks onto the
	     spine when it started, between the years. A job's card rides down from where it ended, and a long
	     project does as a bar. Pointing at a card dims everything else and marks where it
	     ended. On a phone it's all one column, with each card where it started. -->
		<div
			class="timeline relative"
			style:height="{height}px"
			bind:clientWidth={measuredWidth}
			bind:this={spine}
		>
			<span
				aria-hidden="true"
				class="spine absolute bottom-0 w-0.5 bg-dream-teal"
				style:top="{NOW_Y}px"
				style:left={onSpine(2)}
			></span>

			<!-- Where each year starts, whatever else is going on. In front of a card's hook, for one
		     that started or ended that January. -->
			{#each years as { month, y } (month)}
				<span
					aria-hidden="true"
					class="extra absolute z-[25] flex justify-center"
					style:top="{y - HALF_LABEL}px"
					style:left={onSpine(MARKER_WIDTH)}
					style:width="{MARKER_WIDTH}px"
				>
					<span class="bg-dream-navy px-1 text-[13px] leading-5 font-semibold text-dream-cream/70">
						{month.slice(0, 4)}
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
					<!-- When it is. Up to its own card but not over it, and in front of what's dimmed on the
				     other side. One still going ends at the Now marker instead. -->
					{#if label}
						<span
							aria-hidden="true"
							class="absolute z-[51] bg-dream-cream px-2 py-1 text-[15px] font-semibold whitespace-nowrap text-dream-navy"
							style:top="{y - 15}px"
							style:left={litLine.left ? `calc(50% - ${LABEL_REACH}px)` : undefined}
							style:right={litLine.left ? undefined : `calc(50% - ${LABEL_REACH}px)`}
						>
							{label}
						</span>
					{/if}
				{/each}
			{/if}

			<!-- Game jam games, down the top of the After hours column, joined by a dotted trail.
		     Pointing at one shows what it's about and how it placed in its jam. -->
			<div
				class="games absolute top-0 z-40"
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

			<ol class="slots">
				{#each slots as slot, i (`${slot.type}:${slot.name}`)}
					{#if slot.type === 'card'}
						{@const entry = slot.entry}
						{@const onTrack = columns && entry.kind === 'work'}
						{@const bar = bars.get(entry.name)}
						<li>
							{#if bar}
								{@render project(entry, bar)}
							{:else}
								<!-- A job's card starts at the top of this, where the job ended, and sticks to the
						     window on the way down to the bottom, where it started -->
								<div
									class="place absolute"
									style:top="{placed[i].top}px"
									style:height={onTrack ? `${placed[i].bottom - placed[i].top}px` : undefined}
									style:left={cardStyle(entry).left}
									style:right={cardStyle(entry).right}
								>
									<article
										class={[
											CARD,
											onTrack && 'sticky',
											cardClasses[entry.kind],
											FADE,
											cardEmphasis[emphasis(entry)],
											editing.on && 'cursor-pointer'
										]}
										style:top={onTrack ? `${STICK}px` : undefined}
										bind:offsetHeight={heights[entry.name]}
										onpointerenter={() => focus(entry)}
										onpointerleave={() => blur(entry)}
										onfocusin={() => focus(entry)}
										onfocusout={() => blur(entry)}
										onclickcapture={(event) => pick(event, 'timeline', entry.name)}
									>
										{@render card(entry)}
									</article>
								</div>
							{/if}

							<!-- The line from when it ended to when it started, hooked onto the spine at both -->
							{#if onTrack || bar}
								{@const reach = bar ? laneAt(bar) : HALF_GUTTER}
								{@const end = placed[i].end ?? NOW_Y}
								<span
									aria-hidden="true"
									class={['extra absolute w-0.5', FADE, markEmphasis[emphasis(entry)]]}
									style:top="{end}px"
									style:height="{placed[i].start - end}px"
									style:left="calc(50% + {bar ? reach - 2 : -reach}px)"
								></span>
								<span
									aria-hidden="true"
									class={['extra absolute h-0.5', FADE, markEmphasis[emphasis(entry)]]}
									style:top="{end}px"
									style:left={bar ? '50%' : `calc(50% - ${reach}px)`}
									style:width="{reach}px"
								></span>
							{/if}

							<!-- A job's start is along the bottom of its card, once it's ridden down -->
							<span
								aria-hidden="true"
								class={['extra absolute h-0.5', FADE, markEmphasis[emphasis(entry)]]}
								style:top="{placed[i].start - (onTrack ? 2 : 1)}px"
								style:left={hookLeft(entry)}
								style:width="{bar ? laneAt(bar) : HALF_GUTTER}px"
							></span>
						</li>
					{:else if slot.type === 'playlist'}
						{@const { year, title, image, permalink } = slot.playlist}
						<!-- The year's playlist: a line with its cover -->
						<li
							class="absolute"
							style:top="{placed[i].top}px"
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
							style:top="{placed[i].top}px"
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

			<!-- In front of the rest, even a lit line, which ends under it -->
			<span
				aria-hidden="true"
				class={[
					'now absolute z-30 border-2 py-1 text-center text-[15px] font-semibold',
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
	</div>
</SiteShell>

{#if editor}
	{#await editor then { default: TimelineEditor }}
		<TimelineEditor {files} />
	{/await}
{/if}

<style>
	/*
	 * The page is built with the two columns' layout, as there's no telling how wide the window
	 * will be. On a phone, that would show until the page is up and has measured itself, so until
	 * then it's one plain column here instead: everything in order, without the dates on the
	 * spine. Its measurements match the script's, so what's at the top doesn't move. `!important`
	 * is for getting past the positions in `style` attributes.
	 */
	.unmeasured {
		container-type: inline-size;
	}

	/* COLUMNS_FROM */
	@container (width < 640px) {
		.unmeasured .extra {
			display: none;
		}

		.unmeasured .timeline {
			height: auto !important;
		}

		/* NARROW_SPINE, and the Now marker in the middle of it */
		.unmeasured .spine {
			left: 27px !important;
		}

		.unmeasured .now {
			left: 0 !important;
		}

		/* NARROW_CARDS_LEFT */
		.unmeasured .games {
			position: relative;
			left: 0 !important;
			margin-left: 76px;
		}

		.unmeasured .slots {
			display: flex;
			flex-direction: column;
			gap: 20px;
			margin-left: 76px;
		}

		.unmeasured .slots > li,
		.unmeasured .place,
		.unmeasured article {
			position: static;
			height: auto !important;
		}
	}
</style>
