<!--
	@component
	A long project: a bar on its way down to where it started. Clicking it on the way opens it
	over whatever's below it, and it's still open when it gets there.
-->
<script lang="ts">
	import type { TimelineEntry } from '#lib/timeline.js';
	import EntryDisclosure from './EntryDisclosure.svelte';
	import { laneAt, stickAt, type Bar } from './layout.js';
	import { BAR, BAR_GAP, BAR_STICK, HALF_GUTTER, LIT } from './measurements.js';
	import { getView } from './view.svelte.js';

	let {
		entry,
		summary,
		bar
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
		bar: Bar;
	} = $props();

	const view = getView();
	let open = $derived(view.isOpen(entry.name));
	let lit = $derived(view.lit === entry.name);
	/** How thick what joins it to its line is */
	let join = $derived(lit ? LIT : 2);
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
			class={['extra absolute right-full', lit ? 'bg-dream-cream' : 'bg-dream-mint']}
			style:top="{(BAR - join) / 2}px"
			style:height="{join}px"
			style:width="{HALF_GUTTER - laneAt(bar)}px"
		></span>
		<div
			data-project={entry.name}
			class="project pointer-events-auto absolute inset-x-0 top-0"
			style:box-shadow={shadow}
		>
			<EntryDisclosure {entry} {summary} height={BAR} stacks={view.measuredWidth === undefined} />
		</div>
	</div>
</div>
