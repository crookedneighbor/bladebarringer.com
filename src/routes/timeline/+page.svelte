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
		timeline,
		type TimelineEntry
	} from '#lib/timeline.js';

	let { data } = $props();

	/** Newest first, the order they're read in down the page */
	const entries = sortTimeline(timeline);

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source'
	};

	/** Jobs are solid mint cards; open source is outlined */
	const cardClasses = {
		work: 'border-dream-mint bg-dream-mint text-dream-navy',
		'open-source': 'border-dream-teal bg-dream-navy'
	};

	const linkClasses = {
		work: 'decoration-dream-navy/40 hover:decoration-dream-navy',
		'open-source': 'decoration-dream-teal hover:text-dream-mint'
	};

	// The layout's measurements, in px
	/** The Now marker at the top of the spine, and the middle of it */
	const NOW_Y = 24;
	/** Where the first card starts, below the Now marker */
	const CARDS_TOP = 64;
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
		return 136 + summaryLines * 24 + roleLines * 37;
	}

	let tops = $derived(
		interlock(
			entries.map((entry) => ({
				side: columns && entry.kind === 'open-source' ? 1 : 0,
				height: cardHeight(entry)
			})),
			{ start: CARDS_TOP, gap: CARD_GAP, step: CARD_STEP }
		)
	);

	let height = $derived(Math.max(...entries.map((entry, i) => tops[i] + cardHeight(entry))));

	/** Now at the top, then each card's start, for placing the ends between */
	let markers = $derived([
		{ month: monthIndex(data.now), y: NOW_Y },
		...entries.map((entry, i) => ({
			month: monthIndex(entrySpan(entry).start),
			y: tops[i] + MARKER_MIDDLE
		}))
	]);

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
	<h3 class="text-[26px] leading-tight font-medium tracking-[-0.02em]">
		{#if entry.href}
			<a
				href={entry.href}
				target="_blank"
				rel="noreferrer"
				class={['underline decoration-2 underline-offset-4', linkClasses[entry.kind]]}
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

		<ol>
			{#each entries as entry, i (entry.name)}
				<li>
					<article
						class={[
							'absolute flex flex-col gap-1.5 border-2 px-5 py-4 sm:px-6 sm:py-5',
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
