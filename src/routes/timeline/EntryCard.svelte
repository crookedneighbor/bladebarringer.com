<!--
	@component
	A job, riding down beside everything that went on during it, or anything else that just goes
	where it started
-->
<script lang="ts">
	import type { PlacedItem } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import CardBody from './CardBody.svelte';
	import { editing } from './editing.svelte.js';
	import { STICK } from './measurements.js';
	import { CARD, cardClasses, cardEmphasis, FADE } from './styles.js';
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
	let emphasis = $derived(view.emphasis(entry.name));
	let onTrack = $derived(view.columns && entry.kind === 'work');
</script>

<!-- A job's card starts at the top of this, where the job ended, and sticks to the window on the
     way down to the bottom, where it started -->
<div
	class="place absolute"
	style:top="{place.top}px"
	style:height={onTrack ? `${place.bottom - place.top}px` : undefined}
	style:left={view.across(entry.kind).left}
	style:right={view.across(entry.kind).right}
>
	<article
		class={[
			CARD,
			onTrack && 'sticky',
			cardClasses[entry.kind],
			FADE,
			cardEmphasis[emphasis],
			editing.on && 'cursor-pointer'
		]}
		style:top={onTrack ? `${STICK}px` : undefined}
		bind:offsetHeight={view.heights[entry.name]}
		{...view.pointing(entry.name, { list: 'timeline' })}
	>
		<CardBody {entry} {summary} />
	</article>
</div>
