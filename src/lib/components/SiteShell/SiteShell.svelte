<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		header = true,
		headerTone = 'light',
		hero,
		children
	}: {
		/** Whether to show the header; without it, the hero starts as far down as it would anyway */
		header?: boolean;
		/** Light: a cream band across the top. Dark: navy like the rest of the page, ruled off in teal */
		headerTone?: 'light' | 'dark';
		/** Shown on the light band under the header, before the rest of the page */
		hero?: Snippet;
		/** The rest of the page; leave out for a page that's only the hero */
		children?: Snippet;
	} = $props();

	const navLinks = [
		{ label: 'Timeline', href: '/timeline' },
		{ label: 'Playlists', href: '/playlists' }
	];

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

<div class="site min-h-screen overflow-x-clip bg-dream-navy text-dream-cream">
	<!-- A light band across the top of the window, carrying on through the hero -->
	{#if header}
		<!-- Named so it holds still while a view transition changes the page under it -->
		<header
			class={[
				'px-[6vw] py-5 text-[15px]',
				headerTone === 'light'
					? 'bg-dream-cream text-dream-navy'
					: 'border-b-2 border-dream-teal text-dream-cream'
			]}
			style:view-transition-name="site-header"
		>
			<div class="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-4">
				<a href="/" class="flex items-center gap-3 font-semibold no-underline">
					<span aria-hidden="true" class="flex">
						<!-- The first square is the text's colour, so it shows on either band -->
						<span class="size-2.5 bg-current"></span>
						<span class="size-2.5 bg-dream-teal"></span>
						<span class="size-2.5 bg-dream-mint"></span>
					</span>
					Blade Barringer
				</a>
				<nav aria-label="Site" class="flex gap-7 font-medium">
					{#each navLinks as link (link.href)}
						<a
							href={link.href}
							class={[
								'no-underline',
								headerTone === 'light' ? 'hover:text-dream-teal' : 'hover:text-dream-mint'
							]}
						>
							{link.label}
						</a>
					{/each}
				</nav>
			</div>
		</header>
	{/if}

	<main>
		{#if hero}
			<div
				class={[
					'bg-dream-cream px-[6vw] text-dream-navy',
					header ? 'pt-16 sm:pt-18' : 'pt-32 sm:pt-34 phone-landscape:pt-12'
				]}
			>
				<div class="mx-auto max-w-[1100px]">
					{@render hero()}
				</div>
			</div>
		{/if}

		{#if children}
			<div class="px-[6vw] pt-16 sm:pt-18">
				<div class="mx-auto max-w-[1100px]">
					{@render children()}
				</div>
			</div>
		{/if}
	</main>

	<div class="px-[6vw] pt-16 pb-12 sm:pt-18 sm:pb-18">
		<div class="mx-auto max-w-[1100px]">
			<!-- Named so it moves with the page instead of fading out and back in -->
			<footer
				class="flex flex-wrap justify-between gap-x-9 gap-y-4 border-t-2 border-dream-teal pt-6 text-base"
				style:view-transition-name="site-footer"
			>
				<span class="text-dream-mint"> Open Source Code since 2012 </span>
				<span class="flex flex-wrap gap-x-7 gap-y-3 font-medium">
					{#each links as link (link.href)}
						<a
							href={link.href}
							target="_blank"
							rel="noreferrer"
							class="no-underline hover:text-dream-mint"
						>
							{link.label} ↗
						</a>
					{/each}
				</span>
				<p class="w-full text-sm text-dream-mint">
					Colors from the
					<a
						href="https://lospec.com/palette-list/bluedream4"
						target="_blank"
						rel="noreferrer"
						class="underline decoration-dream-teal underline-offset-4 hover:text-dream-cream"
					>
						Blue Dream 4
					</a>
					palette by Snowy Owl, via Lospec.
				</p>
			</footer>
		</div>
	</div>
</div>

<style>
	.site {
		font-family: 'Inter Tight', system-ui, sans-serif;
	}
</style>
