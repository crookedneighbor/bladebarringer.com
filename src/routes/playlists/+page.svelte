<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();
	let { playlists, intros } = $derived(data);
</script>

<svelte:head>
	<!-- For the intros -->
	<link
		href="https://fonts.googleapis.com/css2?family=Newsreader:ital@0;1&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<SiteShell tone="light">
	{#snippet hero()}
		<h1 class="-mt-4 mb-14 text-[clamp(48px,7vw,96px)] leading-none font-medium tracking-[-0.03em]">
			Playlists
		</h1>

		<ul>
			{#each playlists as playlist (playlist.slug)}
				{@const Intro = intros[playlist.slug]}
				<!-- The title's link covers the whole row, under any links in the intro -->
				<li
					class="group relative flex flex-wrap items-start gap-x-14 gap-y-7 border-t-2 border-dream-navy py-11"
				>
					<img
						class="aspect-square w-[300px] max-w-full"
						src={playlist.image}
						alt=""
						style:view-transition-name="Art-{playlist.slug}"
					/>
					<div class="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5">
						<p class="text-[17px] font-semibold text-dream-deep">{playlist.year}</p>
						<h2
							class="text-[clamp(36px,4.6vw,62px)] leading-[1.02] font-medium tracking-[-0.03em] text-balance"
						>
							<a
								href={playlist.permalink}
								class="decoration-3 underline-offset-[6px] group-hover:underline after:absolute after:inset-0"
							>
								{playlist.title}
							</a>
						</h2>
						<div class="intro max-w-[33em] text-[22px] leading-[1.45]">
							{#if Intro}
								<Intro />
							{:else}
								<p>{playlist.description}</p>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ul>
	{/snippet}
</SiteShell>

<style>
	.intro {
		font-family: 'Newsreader', Georgia, serif;
	}

	.intro :global(p + p) {
		margin-top: 1em;
	}

	.intro :global(a) {
		position: relative;
		text-decoration: underline;
		text-decoration-color: var(--color-dream-teal);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
</style>
