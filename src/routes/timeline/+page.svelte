<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { entrySpan, formatMonth, formatSpan, sortTimeline, timeline } from '#lib/timeline.js';

	const entries = sortTimeline(timeline);

	const kindLabels = {
		work: 'Work',
		'open-source': 'Open source',
		games: 'Games'
	};

	/** Solid for a job, hollow for open source, teal for games */
	const markerClasses = {
		work: 'border-dream-mint bg-dream-mint',
		'open-source': 'border-dream-mint bg-dream-navy',
		games: 'border-dream-mint bg-dream-teal'
	};
</script>

<SiteShell>
	{#snippet hero()}
		<div class="flex flex-col gap-5 pb-14">
			<h1 class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]">
				Timeline
			</h1>
			<p class="max-w-[60ch] text-lg">
				Where I’ve worked, and the open source and tiny games I’ve made outside of work along the
				way.
			</p>
		</div>
	{/snippet}

	<ol class="flex flex-col">
		{#each entries as entry (entry.name)}
			{@const span = entrySpan(entry)}
			<li class="group grid gap-x-10 sm:grid-cols-[11rem_1fr]" data-testid="timeline-entry">
				<!-- When, set off to the side on wider screens -->
				<p
					class="border-l-2 border-dream-teal pb-2 pl-8 text-[15px] text-dream-mint sm:border-0 sm:pt-1.5 sm:pb-0 sm:pl-0 sm:text-right"
				>
					{formatSpan(span)}
				</p>

				<!-- The line down the timeline, with a square marker for each entry -->
				<div class="relative border-l-2 border-dream-teal pb-12 pl-8 group-last:pb-0">
					<span
						aria-hidden="true"
						class={['absolute top-2.5 -left-[7px] size-3 border-2', markerClasses[entry.kind]]}
					></span>

					<p class="text-sm font-medium tracking-wide text-dream-mint uppercase">
						{kindLabels[entry.kind]}
					</p>
					<h2 class="text-2xl font-medium">
						{#if entry.href}
							<a
								href={entry.href}
								target="_blank"
								rel="noreferrer"
								class="underline decoration-dream-teal decoration-2 underline-offset-4 hover:text-dream-mint"
							>
								{entry.name}
							</a>
						{:else}
							{entry.name}
						{/if}
					</h2>
					{#if entry.location}
						<p class="text-[15px] text-dream-mint">{entry.location}</p>
					{/if}

					{#if entry.roles.length > 1}
						<ol class="mt-3 flex flex-col gap-2">
							{#each entry.roles as role (role.title)}
								<li>
									<span class="font-medium">{role.title}</span>
									<span class="text-[15px] text-dream-mint">· {formatSpan(role)}</span>
								</li>
							{/each}
						</ol>
					{:else}
						<p class="mt-1 font-medium">{entry.roles[0].title}</p>
					{/if}

					{#if entry.summary}
						<p class="mt-3 max-w-[65ch]">{entry.summary}</p>
					{/if}

					{#if entry.items}
						<ul class="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
							{#each entry.items as item (item.href)}
								<li class="flex flex-col">
									<a
										href={item.href}
										target="_blank"
										rel="noreferrer"
										class="font-medium underline decoration-dream-teal decoration-2 underline-offset-4 hover:text-dream-mint"
									>
										{item.name}
									</a>
									<span class="text-[15px] text-dream-mint">
										{formatMonth(item.month)} · {item.blurb}
									</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</li>
		{/each}
	</ol>
</SiteShell>
