<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();
	let { playlists } = $derived(data);
</script>

<SiteShell>
	{#snippet hero()}
		<div class="flex flex-col gap-5 pb-14">
			<h1 class="text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]">
				Playlists
			</h1>
		</div>
	{/snippet}

	<ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-12">
		{#each playlists as playlist (playlist.slug)}
			<li>
				<a href={playlist.permalink} class="group flex flex-col gap-5 no-underline">
					<img
						class="aspect-square w-full shadow-[10px_10px_0_var(--color-dream-teal)]"
						src={playlist.image}
						alt=""
						style:view-transition-name="Art-{playlist.slug}"
					/>
					<span class="flex flex-col gap-1">
						<span
							class="text-2xl font-medium decoration-dream-mint decoration-2 underline-offset-4 group-hover:underline"
						>
							{playlist.name}
						</span>
						<span class="text-[15px] text-dream-mint">{playlist.description}</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
</SiteShell>
