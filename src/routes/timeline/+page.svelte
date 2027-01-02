<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { games, type Game } from '#lib/games.js';
	import { contributions, timeline, type Contribution, type TimelineEntry } from '#lib/timeline.js';
	import ContributionRow from './ContributionRow.svelte';
	import { editing } from './editing.svelte.js';
	import EntryCard from './EntryCard.svelte';
	import GamesCard from './GamesCard.svelte';
	import LitLine from './LitLine.svelte';
	import { HALF_LABEL, MARKER_WIDTH, NOW_Y } from './measurements.js';
	import PlaylistRow from './PlaylistRow.svelte';
	import ProjectCard from './ProjectCard.svelte';
	import SpineHooks from './SpineHooks.svelte';
	import { FADE, type Emphasis } from './styles.js';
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

	// To begin with, and whenever the page gets longer or shorter
	$effect(() => {
		void view.layout.height;
		view.measureScroll();
	});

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

	/** What a game's about, as HTML */
	function blurb(game: Game) {
		return render ? render.inlineMarkdown(game.blurb) : data.blurbs[game.name];
	}

	const nowClasses: Record<Emphasis, string> = {
		rest: 'border-dream-cream bg-dream-cream text-dream-navy',
		lit: 'border-dream-cream bg-dream-cream text-dream-navy outline-2 outline-offset-2 outline-dream-cream',
		dim: 'border-dream-teal bg-dream-navy text-dream-cream/40'
	};
</script>

<svelte:window
	onscroll={view.measureScroll}
	onresize={view.measureScroll}
	onpointerdown={view.tapAway}
/>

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
		     ended, and a long project does as a bar. Pointing at a card dims everything else and
		     marks where it ended. On a phone it's all one column, with each card where it
		     started. -->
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
					{#if slot.type === 'card'}
						{@const { entry } = slot}
						{@const bar = view.layout.bars.get(slot.name)}
						<li>
							{#if bar}
								<ProjectCard {entry} {bar} summary={summary(entry)} />
							{:else}
								<EntryCard {entry} {place} summary={summary(entry)} />
							{/if}
							<SpineHooks name={entry.name} kind={entry.kind} {place} {bar} />
						</li>
					{:else if slot.type === 'games'}
						<li>
							<GamesCard card={slot.card} {blurb} top={place.top} />
							<SpineHooks name={slot.name} {place} />
						</li>
					{:else if slot.type === 'playlist'}
						<PlaylistRow name={slot.name} playlist={slot.playlist} top={place.top} />
					{:else}
						{@const { contribution } = slot}
						<ContributionRow
							{contribution}
							summary={contributionSummary(contribution)}
							top={place.top}
						/>
					{/if}
				{/each}
			</ol>

			<!-- In front of the rest, even a lit line, which ends under it -->
			<span
				aria-hidden="true"
				class={[
					'now absolute z-30 border-2 py-1 text-center text-[15px] font-semibold',
					FADE,
					nowClasses[view.nowEmphasis]
				]}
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
		.unmeasured :global(article) {
			position: static;
			height: auto !important;
		}
	}
</style>
