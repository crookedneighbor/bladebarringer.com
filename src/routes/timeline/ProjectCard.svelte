<!--
	@component
	A long project: a bar on its way down to where it started. Clicking it on the way opens it
	over whatever's below it, and it's still open when it gets there.
-->
<script lang="ts">
	import type { TimelineEntry } from '#lib/timeline.js';
	import EntryDisclosure from './EntryDisclosure.svelte';
	import { laneAt, stickAt, type Bar } from './layout.js';
	import { BAR, BAR_GAP, BAR_STICK, HALF_GUTTER } from './measurements.js';
	import { getView } from './view.svelte.js';

	let {
		entry,
		summary,
		bar,
		height
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
		bar: Bar;
		/** When it's open */
		height: number;
	} = $props();

	const view = getView();
	let open = $derived(view.isOpen(entry.name));
	let shadow = $derived.by(() => {
		// Hides what's going by in the gap above it
		const above = `0 -${bar.row === 0 ? BAR_STICK : BAR_GAP}px var(--color-dream-navy)`;
		// And keeps it apart from what it's open over
		return open ? `${above}, 0 0 0 6px var(--color-dream-navy), 0 12px 32px 6px #000a` : above;
	});
</script>

<!-- From where it ended down to where it started. In front of everything, which all scrolls by
     behind it, and of the bars stuck below it. -->
<div
	class="place pointer-events-none absolute right-0"
	style:top="{bar.top}px"
	style:height="{bar.start + BAR - bar.top}px"
	style:left={view.across(entry.kind).left}
	style:z-index={50 - bar.row}
>
	<!-- Always a bar's height, so it stays put as the card opens out of the bottom of it -->
	<div class="place sticky" style:top="{stickAt(bar)}px" style:height="{BAR}px">
		<!-- Joins it to its line, wherever it is along it -->
		<span
			aria-hidden="true"
			class="extra absolute right-full h-0.5 bg-dream-mint"
			style:top="{BAR / 2 - 1}px"
			style:width="{HALF_GUTTER - laneAt(bar)}px"
		></span>
		<div
			data-project={entry.name}
			class={[
				'project pointer-events-auto absolute inset-x-0 top-0 transition-[height] duration-200 motion-reduce:transition-none',
				// Not while it's open in the editor, whose outline goes outside it
				view.picked !== entry.name && 'overflow-clip [overflow-clip-margin:5px]'
			]}
			style:height="{open ? height : BAR}px"
			style:box-shadow={shadow}
		>
			<EntryDisclosure {entry} {summary} height={BAR} stacks={view.measuredWidth === undefined} />
		</div>
	</div>
</div>
