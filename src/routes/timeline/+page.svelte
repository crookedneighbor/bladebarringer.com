<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		formatEntrySpan,
		formatSpan,
		groupByStartYear,
		timeline,
		type TimelineEntry
	} from '#lib/timeline.js';

	const years = groupByStartYear(timeline);

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source'
	};

	/** Jobs are solid mint cards; open source is outlined */
	const cardClasses = {
		work: 'border-dream-mint bg-dream-mint text-dream-navy',
		'open-source': 'border-dream-teal'
	};

	const linkClasses = {
		work: 'decoration-dream-navy/40 hover:decoration-dream-navy',
		'open-source': 'decoration-dream-teal hover:text-dream-mint'
	};
</script>

{#snippet card(entry: TimelineEntry)}
	<article
		class={['flex flex-col gap-1.5 border-2 px-5 py-4 sm:px-6 sm:py-5', cardClasses[entry.kind]]}
	>
		<p class="text-[13px] font-semibold tracking-wider uppercase">
			{kindLabels[entry.kind]} · {formatEntrySpan(entry)}
		</p>
		<h3 class="text-[26px] leading-tight font-medium tracking-[-0.02em]">
			{#if entry.href}
				<a
					href={entry.href}
					target="_blank"
					rel="noreferrer"
					class={['underline decoration-2 underline-offset-4', linkClasses[entry.kind]]}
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

		{#if entry.summary}
			<p class="leading-normal">{entry.summary}</p>
		{/if}

		<!-- More than one role there: each in turn, newest first -->
		{#if entry.roles.length > 1}
			<ol class="mt-2 flex flex-col text-[15px]">
				{#each entry.roles as role (role.title)}
					<li class="flex flex-wrap justify-between gap-x-4 border-t border-current/30 py-2">
						<span class="font-semibold">{role.title}</span>
						<span>{formatSpan(role)}</span>
					</li>
				{/each}
			</ol>
		{/if}
	</article>
{/snippet}

<SiteShell>
	{#snippet hero()}
		<div class="flex flex-col gap-5 pb-14">
			<h1 class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]">
				Timeline
			</h1>
			<p class="max-w-[60ch] text-lg">
				Where I’ve worked, and the open source I’ve made outside of work along the way.
			</p>
		</div>
	{/snippet}

	<!-- Which side is which, over the two sides when there are two -->
	<div
		aria-hidden="true"
		class="mb-8 hidden grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)] text-lg font-semibold sm:grid"
	>
		<span class="text-right">Day jobs</span>
		<span></span>
		<span>After hours</span>
	</div>

	<!-- A year for each row, on a line down the middle: jobs to its left, open source to its
	     right. On a phone the line runs down the left, with everything to its right. -->
	<div class="relative">
		<span
			aria-hidden="true"
			class="absolute inset-y-0 left-7 w-0.5 -translate-x-1/2 bg-dream-teal sm:left-1/2"
		></span>

		<ol class="flex flex-col gap-6">
			{#each years as { year, work, openSource } (year)}
				<li
					class="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)] sm:gap-x-0"
				>
					<h2
						class="relative col-start-1 row-start-1 mt-4 self-start justify-self-center border-2 border-dream-mint bg-dream-navy px-2 py-1 text-[15px] font-semibold sm:col-start-2"
					>
						{year}
					</h2>

					{#if work.length}
						<div class="col-start-2 flex flex-col gap-4 sm:col-start-1 sm:row-start-1">
							{#each work as entry (entry.name)}
								{@render card(entry)}
							{/each}
						</div>
					{/if}

					{#if openSource.length}
						<div class="col-start-2 flex flex-col gap-4 sm:col-start-3 sm:row-start-1">
							{#each openSource as entry (entry.name)}
								{@render card(entry)}
							{/each}
						</div>
					{/if}
				</li>
			{/each}
		</ol>
	</div>
</SiteShell>
