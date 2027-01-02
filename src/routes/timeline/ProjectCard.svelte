<!--
	@component
	A long project or contribution: a bar on its way down to where it started. Clicking it on the way opens it
	over whatever's below it, and it's still open when it gets there.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { laneAt, type Bar } from './layout.js';
	import { BAR, BAR_GAP, BAR_STICK, HALF_GUTTER, LIT } from './measurements.js';
	import { getView } from './view.svelte.js';

	let {
		bar,
		children
	}: {
		bar: Bar;
		/** Its row, and what opens under it */
		children: Snippet;
	} = $props();

	const view = getView();
	let open = $derived(view.isOpen(bar.name));
	let lit = $derived(view.lit === bar.name);
	/** How thick what joins it to its line is */
	let join = $derived(lit ? LIT : 2);
	let stick = $derived(view.stickAt(bar));
	let shadow = $derived.by(() => {
		// Hides what's going by in the gap above it
		const above = `0 -${stick === BAR_STICK ? BAR_STICK : BAR_GAP}px var(--color-dream-navy)`;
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
	style:left={view.across().left}
	style:z-index={50 - bar.order}
>
	<!-- Always a bar's height, so it stays put as the card opens out of the bottom of it -->
	<div class="place sticky" style:top="{stick}px" style:height="{BAR}px">
		<!-- Joins it to its line, wherever it is along it -->
		<span
			aria-hidden="true"
			class={['extra absolute right-full', lit ? 'bg-dream-cream' : 'bg-dream-mint']}
			style:top="{(BAR - join) / 2}px"
			style:height="{join}px"
			style:width="{HALF_GUTTER - laneAt(bar)}px"
		></span>
		<div
			data-project={bar.name}
			class="project pointer-events-auto absolute inset-x-0 top-0"
			style:box-shadow={shadow}
		>
			{@render children()}
		</div>
	</div>
</div>
