<!--
	@component
	What's written on a card
-->
<script lang="ts">
	import { formatEntrySpan, formatSpan } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import { MARKDOWN } from './styles.js';

	let {
		entry,
		summary
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
	} = $props();

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source',
		'side-project': 'Side project',
		music: 'Music'
	};
</script>

<p class="text-[13px] font-semibold tracking-wider uppercase">
	{kindLabels[entry.kind]} · {formatEntrySpan(entry)}
</p>
<h3 class="flex items-center gap-3 text-[26px] leading-tight font-medium tracking-[-0.02em]">
	{#if entry.logo}
		<img src={entry.logo} alt="" class="size-10 shrink-0 object-contain" />
	{/if}
	{#if entry.href}
		<a
			href={entry.href}
			target="_blank"
			rel="noreferrer"
			class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
		>
			{entry.name}
		</a>
	{:else}
		{entry.name}
	{/if}
</h3>

{#if entry.roles.length === 1}
	<p class="font-medium">
		{entry.roles[0].title}{#if entry.location}&nbsp;· {entry.location}{/if}
	</p>
{:else if entry.location}
	<p class="font-medium">{entry.location}</p>
{/if}

{#if summary}
	<div class={['leading-normal', MARKDOWN]}>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
		{@html summary}
	</div>
{/if}

{#if entry.links}
	<p class="flex flex-wrap gap-x-4 font-medium">
		{#each entry.links as link, i (i)}
			<a
				href={link.href}
				target="_blank"
				rel="noreferrer"
				class="underline decoration-dream-navy/40 decoration-2 underline-offset-4 hover:decoration-dream-navy"
			>
				{link.label}
			</a>
		{/each}
	</p>
{/if}

<!-- More than one role there: each in turn, newest first -->
{#if entry.roles.length > 1}
	<ol class="mt-2 flex flex-col text-[15px]">
		{#each entry.roles as role, i (i)}
			<li class="flex flex-wrap justify-between gap-x-4 border-t border-current/30 py-2">
				<span class="font-semibold">{role.title}</span>
				<span>{formatSpan(role)}</span>
			</li>
		{/each}
	</ol>
{/if}
