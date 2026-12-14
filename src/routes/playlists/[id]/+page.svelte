<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { formatPlaylistTime, formatTrackTime } from '#lib/playlists/playlist.js';

	let { data } = $props();
	let { playlist, tracks } = $derived(data);

	// "2024 - Patterns in Repeat": the year goes over the title
	let year = $derived(playlist.name.split(' - ')[0]);
	let title = $derived(playlist.name.split(' - ').slice(1).join(' - ') || playlist.name);
	let totalTime = $derived(
		formatPlaylistTime(tracks.reduce((total, track) => total + track.duration, 0))
	);
</script>

<SiteShell>
	{#snippet hero()}
		<div class="flex flex-wrap items-center gap-14 pb-14">
			<img
				src={playlist.art}
				alt="Cover art for {playlist.name}"
				width="380"
				height="380"
				class="aspect-square w-[380px] max-w-full shrink-0 shadow-[12px_12px_0_var(--color-dream-teal)]"
				style:view-transition-name="Art-{playlist.slug}"
			/>
			<div class="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
				<p class="text-[15px] font-semibold tracking-[0.08em] uppercase">
					{year} · {tracks.length} songs · {totalTime}
				</p>
				<h1
					class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em] text-balance"
				>
					{title}
				</h1>
				<div class="intro max-w-[34em] text-xl leading-normal">
					{@render data.intro()}
				</div>
				<div class="mt-1">
					<a
						href={tracks[0].permalink}
						class="inline-flex min-h-12 items-center gap-2.5 bg-dream-navy px-5 text-[17px] font-semibold text-dream-cream no-underline hover:bg-dream-teal"
					>
						<svg aria-hidden="true" width="14" height="16" viewBox="0 0 14 16">
							<path d="M1 1l12 7-12 7z" class="fill-dream-mint" />
						</svg>
						Start with track 1
					</a>
				</div>
			</div>
		</div>
	{/snippet}

	<div class="mb-7 flex flex-wrap items-baseline justify-between gap-3">
		<h2 class="text-4xl font-medium tracking-[-0.02em]">The songs</h2>
		<p class="text-[15px] text-dream-mint">
			Each one has a page with why it's here, and a way to play it.
		</p>
	</div>
	<ol
		class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,500px),1fr))] gap-x-12 border-t-2 border-dream-teal"
	>
		{#each tracks as track (track.id)}
			<li class="border-b border-dream-teal/55">
				<a
					href={track.permalink}
					class="group flex items-center gap-4 px-2 py-3 no-underline transition-colors hover:bg-dream-mint/10 focus-visible:bg-dream-mint/10"
				>
					<span
						class="w-8 shrink-0 text-right text-[22px] font-medium text-dream-mint tabular-nums"
					>
						{track.number}
					</span>
					<img
						src={track.img}
						alt=""
						width="52"
						height="52"
						class="size-13 shrink-0 object-cover"
						style:view-transition-name="art-{track.id}"
					/>
					<span class="flex min-w-0 flex-auto flex-col gap-0.5">
						<!-- The name gets cut short to fit, but not the explicit mark after it -->
						<span class="flex items-center gap-2">
							<span
								class="truncate text-lg font-medium decoration-dream-mint decoration-2 underline-offset-4 group-hover:underline"
							>
								{track.name}
							</span>
							{#if track.explicit}
								<span
									class="shrink-0 border border-dream-mint px-1.5 text-[11px] font-semibold text-dream-mint"
									title="Explicit"
								>
									E<span class="sr-only">xplicit</span>
								</span>
							{/if}
						</span>
						<span class="truncate text-[15px] text-dream-mint">{track.artist}</span>
					</span>
					<span class="shrink-0 text-[15px] text-dream-mint tabular-nums">
						{formatTrackTime(track.duration)}
					</span>
				</a>
			</li>
		{/each}
	</ol>
</SiteShell>

<style>
	/* The intro is markdown: space out its paragraphs, and underline its links like the homepage's */
	.intro :global(p + p) {
		margin-top: 1em;
	}

	.intro :global(a) {
		text-decoration: underline;
		text-decoration-color: var(--color-dream-teal);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
</style>
