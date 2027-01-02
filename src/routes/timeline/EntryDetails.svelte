<!--
	@component
	What there is to say about a job, project or album, under its name
-->
<script lang="ts">
	import { formatSpan, linkLabel } from '#lib/timeline-helpers.js';
	import type { Role, TimelineEntry } from '#lib/timeline.js';
	import { LINK, MARKDOWN } from './styles.js';

	let {
		entry,
		kind,
		summary,
		linked = false
	}: {
		entry: TimelineEntry;
		/** What kind of thing it is, where nothing above says */
		kind?: string;
		/** Its summary, as HTML */
		summary?: string;
		/** Whether to link to it, where its name isn't a link */
		linked?: boolean;
	} = $props();

	/** Its dates, if it has its own */
	function roleDates({ start, end }: Role) {
		return start && formatSpan({ start, end });
	}

	let facts = $derived(
		[kind, entry.roles.length === 1 && entry.roles[0].title, entry.location].filter(Boolean)
	);
	let links = $derived([
		...(linked && entry.href ? [{ label: linkLabel(entry.href), href: entry.href }] : []),
		...(entry.links ?? [])
	]);
</script>

{#if facts.length > 0}
	<p class="font-medium">{facts.join(' · ')}</p>
{/if}

{#if summary}
	<div class={['leading-normal', MARKDOWN]}>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
		{@html summary}
	</div>
{/if}

{#if links.length > 0}
	<p class="flex flex-wrap gap-x-4 font-medium">
		{#each links as link, i (i)}
			<a href={link.href} target="_blank" rel="noreferrer" class={LINK}>{link.label}</a>
		{/each}
	</p>
{/if}

<!-- More than one role there: each in turn, newest first -->
{#if entry.roles.length > 1}
	<ol class="mt-2 flex flex-col text-[15px]">
		{#each entry.roles as role, i (i)}
			<li class="flex flex-wrap justify-between gap-x-4 border-t border-current/30 py-2">
				<span class="font-semibold">{role.title}</span>
				<span>{roleDates(role)}</span>
			</li>
		{/each}
	</ol>
{/if}
