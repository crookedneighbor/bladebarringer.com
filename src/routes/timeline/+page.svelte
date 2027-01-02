<script lang="ts">
	import { onMount } from 'svelte';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { games, type Game } from '#lib/games.js';
	import { contributions, timeline, type Contribution, type TimelineEntry } from '#lib/timeline.js';
	import ContributionRow from './ContributionRow.svelte';
	import { editing } from './editing.svelte.js';
	import EntryDisclosure from './EntryDisclosure.svelte';
	import GamesCard from './GamesCard.svelte';
	import JobCard from './JobCard.svelte';
	import LitLine from './LitLine.svelte';
	import { HALF_LABEL, MARKER_WIDTH, NOW_Y } from './measurements.js';
	import PlaylistRow from './PlaylistRow.svelte';
	import ProjectCard from './ProjectCard.svelte';
	import SpineHooks from './SpineHooks.svelte';
	import { isJob, type Slot } from './layout.js';
	import { setView, TimelineView } from './view.svelte.js';

	let { data } = $props();

	/** What's in the files */
	const files = { timeline, contributions, games };

	/** Only on the dev server: editing the timeline right on it */
	const editor = import.meta.env.DEV ? import('./TimelineEditor.svelte') : undefined;

	/** While it's being edited, the timeline shows the edits as they're made */
	let source = $derived((editing.on && editing.shown) || files);
	/** The Markdown renderer, while editing, for summaries as they're typed */
	let render = $derived(editing.on ? editing.markdown : undefined);

	const view = setView(
		new TimelineView(() => ({ source, playlists: data.playlists, now: data.now }))
	);

	// It can start part way down, like when coming back to it
	onMount(view.scroll);

	/** Each card's summary, rendered as it's typed while editing */
	function summary(entry: TimelineEntry) {
		if (!render) return data.summaries[entry.name];
		return entry.summary && render.markdown(entry.summary);
	}

	/** A contribution's, which is only a line */
	function contributionSummary({ name, summary }: Contribution) {
		return render ? render.inlineMarkdown(summary) : data.contributionSummaries[name];
	}

	/** What a game's about, as HTML */
	function blurb(game: Game) {
		return render ? render.inlineMarkdown(game.blurb) : data.blurbs[game.name];
	}
</script>

<svelte:window
	onscroll={view.scroll}
	onresize={view.scroll}
	onpointerdown={view.pressAway}
	onkeydown={view.escape}
/>

{#snippet row(slot: Slot, isBar: boolean)}
	{@const height = view.rowHeight(slot)}
	<!-- A bar's row only gets taller before the page has measured itself -->
	{@const stacks = !isBar || view.measuredWidth === undefined}
	{#if slot.type === 'card'}
		<EntryDisclosure entry={slot.entry} summary={summary(slot.entry)} {height} {stacks} />
	{:else if slot.type === 'games'}
		<GamesCard card={slot.card} {blurb} {height} />
	{:else if slot.type === 'playlist'}
		<PlaylistRow name={slot.name} playlist={slot.playlist} {height} />
	{:else}
		<ContributionRow
			contribution={slot.contribution}
			summary={contributionSummary(slot.contribution)}
			{height}
			{stacks}
			outlined={isBar}
		/>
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

	<div class={{ unmeasured: view.measuredWidth === undefined }}>
		{#if view.columns}
			<div
				aria-hidden="true"
				class="extra mb-8 grid grid-cols-[1fr_6rem_1fr] text-lg font-semibold"
			>
				<span class="text-right">Day jobs</span>
				<span></span>
				<span>After hours</span>
			</div>
		{/if}

		<!-- Jobs down the left of the spine and everything else down the right. Each card hooks onto
		     the spine when it started, between the years. A job's card rides down from where it
		     ended, and a long project or contribution does as a bar. Everything but the jobs opens in place,
		     moving what's below it down, and lights up the time it covers on the spine. On a phone it's
		     all one column, with each card where it started. -->
		<div
			class="timeline relative"
			style:height="{view.layout.height}px"
			bind:clientWidth={view.measuredWidth}
			bind:this={view.element}
		>
			<span
				aria-hidden="true"
				class="spine absolute bottom-0 w-0.5 bg-dream-teal"
				style:top="{NOW_Y}px"
				style:left={view.onSpine(2)}
			></span>

			<!-- Where each year starts, whatever else is going on. In front of a card's hook, for one
			     that started or ended that January. -->
			{#each view.layout.years as { month, y } (month)}
				<span
					aria-hidden="true"
					class="extra absolute z-[25] flex justify-center"
					style:top="{y - HALF_LABEL}px"
					style:left={view.onSpine(MARKER_WIDTH)}
					style:width="{MARKER_WIDTH}px"
				>
					<span class="bg-dream-navy px-1 text-[13px] leading-5 font-semibold text-dream-cream/70">
						{month.slice(0, 4)}
					</span>
				</span>
			{/each}

			<LitLine />

			<ol class="slots" style:--top="{view.layout.placed[0]?.top}px">
				{#each view.slots as slot, i (`${slot.type}:${slot.name}`)}
					{@const place = view.layout.placed[i]}
					{@const bar = view.layout.bars.get(slot.name)}
					<li>
						{#if slot.type === 'card' && isJob(slot)}
							<JobCard entry={slot.entry} summary={summary(slot.entry)} {place} />
						{:else if bar}
							<ProjectCard {bar}>{@render row(slot, true)}</ProjectCard>
						{:else}
							<div
								class="place absolute"
								style:top="{place.top}px"
								style:left={view.across().left}
								style:right={view.across().right}
							>
								{@render row(slot, false)}
							</div>
						{/if}
						{#if slot.type === 'card' || slot.type === 'games' || bar}
							<SpineHooks kind={slot.type === 'card' ? slot.entry.kind : undefined} {place} {bar} />
						{/if}
					</li>
				{/each}
			</ol>

			<!-- In front of the rest, even a lit line, which ends under it -->
			<span
				aria-hidden="true"
				class="now absolute z-30 border-2 border-dream-cream bg-dream-cream py-1 text-center text-[15px] font-semibold text-dream-navy"
				style:top="{NOW_Y - 16}px"
				style:left={view.onSpine(MARKER_WIDTH)}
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
	 * spine. Its measurements match `measurements.ts`, so what's at the top doesn't move.
	 * `!important` is for getting past the positions in `style` attributes.
	 */
	.unmeasured {
		container-type: inline-size;
	}

	/* Without JavaScript nothing makes room for what's opened, so it goes over what's below */
	.unmeasured :global(details[open]) {
		position: relative;
		z-index: 40;
	}

	/* COLUMNS_FROM */
	@container (width < 640px) {
		.unmeasured :global(.extra) {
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

		/* NARROW_CARDS_LEFT, and the first thing as far down as it's placed */
		.unmeasured .slots {
			display: flex;
			flex-direction: column;
			gap: 20px;
			margin-left: 76px;
			padding-top: var(--top);
		}

		.unmeasured .slots > :global(li),
		.unmeasured :global(.place),
		.unmeasured :global(.project),
		.unmeasured :global(article) {
			position: static;
			height: auto !important;
		}
	}
</style>
