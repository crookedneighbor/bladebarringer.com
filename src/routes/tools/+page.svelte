<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();

	const linkClass =
		'text-2xl font-medium decoration-dream-mint decoration-2 underline-offset-4 hover:underline';
</script>

<!-- The tools that edit the site's files, which only run on the dev server -->
<SiteShell>
	{#snippet hero()}
		<div class="flex flex-col gap-5 pb-14">
			<h1 class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]">
				Tools
			</h1>
			<p class="max-w-[60ch] text-lg">
				For editing the site. They only run on the dev server, and save into the repo.
			</p>
		</div>
	{/snippet}

	<ul class="flex max-w-3xl flex-col border-t-2 border-dream-teal">
		<li class="flex flex-col gap-1.5 border-b border-dream-teal/50 py-6">
			<a href="/tools/timeline-editor" class={linkClass}>Timeline editor</a>
			<p class="text-dream-mint">
				The cards, contributions and jam games on the timeline, with a live preview.
			</p>
		</li>
		<li class="flex flex-col gap-1.5 border-b border-dream-teal/50 py-6">
			<h2 class="text-2xl font-medium">Playlist editor</h2>
			<p class="text-dream-mint">
				A playlist's name, intro and share images, and each song's blurb and lyrics.
			</p>
			<ul class="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-lg">
				{#each data.playlists as playlist (playlist.id)}
					<li>
						<a
							href="/tools/playlist-editor/{playlist.id}"
							class="underline decoration-dream-teal decoration-2 underline-offset-4 hover:decoration-dream-mint"
						>
							{playlist.name}
						</a>
					</li>
				{:else}
					<li class="text-dream-cream/70">No playlists yet</li>
				{/each}
			</ul>
		</li>
	</ul>
</SiteShell>
