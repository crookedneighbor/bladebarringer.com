<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const links = [
		{ label: 'GitHub', href: 'https://github.com/crookedneighbor' },
		{ label: 'itch.io', href: 'https://bladebarringer.itch.io/' },
		{ label: 'Bandcamp', href: 'https://bandcamp.com/crookedneighbor' },
		{ label: 'Bluesky', href: 'https://bsky.app/profile/bladebarringer.com' }
	];
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<div class="site min-h-screen bg-[#FAFAF7] px-[6vw] py-12 text-zinc-900 sm:py-18">
	<div class="mx-auto flex max-w-[1100px] flex-col gap-16 sm:gap-18">
		<header class="flex flex-wrap items-baseline justify-between gap-4 text-[15px] text-zinc-600">
			<a href="/" class="font-semibold text-zinc-900 no-underline">Blade Barringer</a>
			<span>Chicago, IL</span>
		</header>

		<main>
			{@render children()}
		</main>

		<footer
			class="flex flex-wrap justify-between gap-x-9 gap-y-4 border-t border-zinc-200 pt-6 text-base"
		>
			<span class="text-zinc-600">
				Code since 2012: markdown-it plugins, a Scryfall API client, Godot jam templates.
			</span>
			<span class="flex flex-wrap gap-x-7 gap-y-3 font-medium">
				{#each links as link (link.href)}
					<a href={link.href} class="no-underline hover:text-orange-800">{link.label} ↗</a>
				{/each}
			</span>
		</footer>
	</div>
</div>

<style>
	.site {
		font-family: 'Inter Tight', system-ui, sans-serif;
	}
</style>
