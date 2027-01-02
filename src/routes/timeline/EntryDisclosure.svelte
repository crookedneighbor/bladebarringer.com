<!--
	@component
	A project or album: its name, and what it was once it's opened
-->
<script lang="ts">
	import { formatEntrySpan } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import Disclosure from './Disclosure.svelte';
	import EntryDetails from './EntryDetails.svelte';

	let {
		entry,
		summary,
		height,
		stacks
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
		/** Its row's */
		height: number;
		stacks?: boolean;
	} = $props();

	const kinds: Record<TimelineEntry['kind'], string> = {
		work: 'Work',
		'open-source': 'Open source',
		'side-project': 'Side project',
		music: 'Music'
	};
</script>

<Disclosure
	name={entry.name}
	dates={formatEntrySpan(entry)}
	list="timeline"
	{height}
	{stacks}
	outlined
>
	{#snippet icon()}
		{#if entry.logo}
			<span class="grid size-7 shrink-0 place-items-center bg-dream-cream">
				<img src={entry.logo} alt="" class="size-6 object-contain" />
			</span>
		{/if}
	{/snippet}
	<EntryDetails {entry} kind={kinds[entry.kind]} {summary} linked />
</Disclosure>
