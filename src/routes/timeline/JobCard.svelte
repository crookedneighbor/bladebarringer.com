<!--
	@component
	A job, riding down beside everything that went on during it. Always open, as the jobs are
	what most people come to read.
-->
<script lang="ts">
	import { formatEntrySpan, type PlacedItem } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import { editing } from './editing.svelte.js';
	import EntryDetails from './EntryDetails.svelte';
	import { STICK } from './measurements.js';
	import { JOB, LINK, PICKED } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		entry,
		summary,
		place
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
		place: PlacedItem;
	} = $props();

	const view = getView();
</script>

<!-- Its card starts at the top of this, where the job ended, and sticks to the window on the way
     down to the bottom, where it started -->
<div
	class="place absolute"
	style:top="{place.top}px"
	style:height={view.columns ? `${place.bottom - place.top}px` : undefined}
	style:left={view.across(entry.kind).left}
	style:right={view.across(entry.kind).right}
>
	<article
		class={[
			JOB,
			view.columns && 'sticky',
			view.picked === entry.name && PICKED,
			editing.on && 'cursor-pointer'
		]}
		style:top={view.columns ? `${STICK}px` : undefined}
		bind:offsetHeight={view.cards[entry.name]}
		onclickcapture={view.picking('timeline', entry.name)}
	>
		<p class="text-[13px] font-semibold tracking-wider uppercase">
			Work · {formatEntrySpan(entry)}
		</p>
		<h3 class="flex items-center gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em]">
			{#if entry.logo}
				<img src={entry.logo} alt="" class="size-10 shrink-0 object-contain" />
			{/if}
			{#if entry.href}
				<a href={entry.href} target="_blank" rel="noreferrer" class={LINK}>{entry.name}</a>
			{:else}
				{entry.name}
			{/if}
		</h3>
		<EntryDetails {entry} {summary} />
	</article>
</div>
