<!--
	@component
	What joins a card to the spine: at when it started, and if it has a line down to there from
	when it ended, at that too
-->
<script lang="ts">
	import type { PlacedItem } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import { laneAt, type Bar } from './layout.js';
	import { HALF_GUTTER, NOW_Y } from './measurements.js';
	import { FADE, markEmphasis } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		entry,
		place,
		bar
	}: {
		entry: TimelineEntry;
		place: PlacedItem;
		/** For a long project */
		bar?: Bar;
	} = $props();

	const view = getView();
	let emphasis = $derived(view.emphasis(entry.name));
	let onTrack = $derived(view.columns && entry.kind === 'work');
	/** How far from the spine its line is */
	let reach = $derived(bar ? laneAt(bar) : HALF_GUTTER);
</script>

<!-- The line from when it ended to when it started, hooked onto the spine at both -->
{#if onTrack || bar}
	{@const end = place.end ?? NOW_Y}
	<span
		aria-hidden="true"
		class={['extra absolute w-0.5', FADE, markEmphasis[emphasis]]}
		style:top="{end}px"
		style:height="{place.start - end}px"
		style:left="calc(50% + {bar ? reach - 2 : -reach}px)"
	></span>
	<span
		aria-hidden="true"
		class={['extra absolute h-0.5', FADE, markEmphasis[emphasis]]}
		style:top="{end}px"
		style:left={bar ? '50%' : `calc(50% - ${reach}px)`}
		style:width="{reach}px"
	></span>
{/if}

<!-- A job's start is along the bottom of its card, once it's ridden down -->
<span
	aria-hidden="true"
	class={['extra absolute h-0.5', FADE, markEmphasis[emphasis]]}
	style:top="{place.start - (onTrack ? 2 : 1)}px"
	style:left={view.hookLeft(entry.kind)}
	style:width="{reach}px"
></span>
