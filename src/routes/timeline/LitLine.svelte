<!--
	@component
	Marks the start and end of what's pointed at on the spine, in front of the cards it passes
-->
<script lang="ts">
	import { LABEL_REACH, LABEL_TOP } from './measurements.js';
	import { getView } from './view.svelte.js';

	const view = getView();
	let line = $derived(view.litLine);
</script>

{#if line}
	{#each line.ends as { y, to, reach, label }, i (i)}
		<span
			aria-hidden="true"
			class="absolute z-20 border-l-2 border-dotted border-dream-cream"
			style:left="calc(50% + {(line.left ? -reach : reach) - 1}px)"
			style:top="{Math.min(y, to)}px"
			style:height="{Math.abs(to - y)}px"
		></span>
		<span
			aria-hidden="true"
			class="absolute z-20 border-t-2 border-dotted border-dream-cream"
			style:left={line.left ? `calc(50% - ${reach}px)` : '50%'}
			style:width="{reach}px"
			style:top="{y - 1}px"
		></span>
		<!-- When it is. Up to its own card but not over it, and in front of what's dimmed on the
		     other side. One still going ends at the Now marker instead. -->
		{#if label}
			<span
				aria-hidden="true"
				class="absolute z-[51] bg-dream-cream px-2 py-1 text-[15px] font-semibold whitespace-nowrap text-dream-navy"
				style:top="{Math.max(y - 15, LABEL_TOP)}px"
				style:left={line.left ? `calc(50% - ${LABEL_REACH}px)` : undefined}
				style:right={line.left ? undefined : `calc(50% - ${LABEL_REACH}px)`}
			>
				{label}
			</span>
		{/if}
	{/each}
{/if}
