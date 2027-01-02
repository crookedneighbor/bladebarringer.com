<!--
	@component
	Lights up the time that the last thing opened covers: a thick line beside the spine, joined to
	it at the start and the end
-->
<script lang="ts">
	import { HALF_GUTTER, LIT, LIT_DOT } from './measurements.js';
	import { getView } from './view.svelte.js';

	const view = getView();
	let line = $derived(view.litLine);

	/** Something's left edge, from how far from the spine it starts and ends */
	function leftOf(from: number, to: number) {
		return `calc(50% + ${line?.left ? -to : from}px)`;
	}
</script>

{#if line}
	{@const { start, end, lane, toCard } = line}
	{@const ends = end === undefined ? [start] : [start, end]}
	{#if end !== undefined}
		<span
			aria-hidden="true"
			class="absolute z-20 bg-dream-cream"
			style:top="{end - LIT / 2}px"
			style:height="{start - end + LIT}px"
			style:left={leftOf(lane - LIT, lane)}
			style:width="{LIT}px"
		></span>
	{/if}
	{#each ends as y, i (i)}
		{@const reach = toCard && i === 0 ? HALF_GUTTER : lane}
		<span
			aria-hidden="true"
			class="absolute z-20 bg-dream-cream"
			style:top="{y - LIT / 2}px"
			style:height="{LIT}px"
			style:left={leftOf(0, reach)}
			style:width="{reach}px"
		></span>
		<!-- Ringed, to stand out from the lines that meet there -->
		<span
			aria-hidden="true"
			class="absolute z-20 rounded-full border-[3px] border-dream-navy bg-dream-cream"
			style:top="{y - LIT_DOT / 2}px"
			style:left={view.onSpine(LIT_DOT)}
			style:width="{LIT_DOT}px"
			style:height="{LIT_DOT}px"
		></span>
	{/each}
{/if}
