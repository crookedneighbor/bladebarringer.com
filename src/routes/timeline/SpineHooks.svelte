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
	import { getView } from './view.svelte.js';

	let {
		kind,
		place,
		bar
	}: {
		/** Left out for what isn't a job or a project */
		kind?: TimelineEntry['kind'];
		place: PlacedItem;
		/** For a long project or contribution */
		bar?: Bar;
	} = $props();

	const view = getView();
	let onTrack = $derived(view.columns && kind === 'work');
	/** How far from the spine its line is */
	let reach = $derived(bar ? laneAt(bar) : HALF_GUTTER);
</script>

<!-- The line from when it ended to when it started, hooked onto the spine at both -->
{#if onTrack || bar}
	{@const end = place.end ?? NOW_Y}
	<span
		aria-hidden="true"
		class="extra absolute w-0.5 bg-dream-mint"
		style:top="{end}px"
		style:height="{place.start - end}px"
		style:left="calc(50% + {bar ? reach - 2 : -reach}px)"
	></span>
	<span
		aria-hidden="true"
		class="extra absolute h-0.5 bg-dream-mint"
		style:top="{end}px"
		style:left={bar ? '50%' : `calc(50% - ${reach}px)`}
		style:width="{reach}px"
	></span>
{/if}

<!-- A job's start is along the bottom of its card, once it's ridden down -->
<span
	aria-hidden="true"
	class="extra absolute h-0.5 bg-dream-mint"
	style:top="{place.start - (onTrack ? 2 : 1)}px"
	style:left={view.hookLeft(kind)}
	style:width="{reach}px"
></span>
