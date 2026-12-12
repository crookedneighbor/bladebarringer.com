<script lang="ts">
	import { formatPostDate } from '#lib/posts.js';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import Cloud from '#lib/components/Character/Cloud.svelte';
	import Playground from '#lib/components/Character/Playground.svelte';
	import { pikuniku, uno } from '#lib/components/Character/characters.js';

	let { data } = $props();

	let heading = $state<HTMLElement>();

	const linkClass =
		'underline decoration-dream-mint decoration-3 underline-offset-[6px] hover:text-dream-mint';
</script>

<SiteShell>
	<div class="flex flex-col gap-16 sm:gap-18">
		<!-- Isolated so the scenery can sit behind everything in it, but not behind the page -->
		<div class="relative isolate flex flex-col gap-16 sm:gap-18">
			<!-- Scenery standing on the grass at the right edge of the window, behind the
			     text and the characters -->
			<img
				src="/scenery.png"
				alt=""
				width="202"
				height="157"
				class="scenery"
				data-testid="scenery"
			/>

			<!-- The cloud floats over the heading, down to the top of the grass -->
			<div class="pointer-events-none absolute inset-x-0 top-0 bottom-8">
				<Cloud text={heading} />
			</div>

			<h1
				bind:this={heading}
				class="text-[clamp(32px,3.9vw,52px)] leading-[1.18] font-medium tracking-[-0.02em]"
			>
				Hi, I'm Blade. I write software for Magic players at
				<a class={linkClass} href="https://github.com/scryfall" data-ledge>Scryfall</a>, make
				<a class={linkClass} href="https://bladebarringer.itch.io/" data-ledge>
					tiny games in three hours
				</a>
				with friends, and buy far too many
				<a class={linkClass} href="https://bandcamp.com/crookedneighbor" data-ledge>
					records on Bandcamp
				</a>.
			</h1>

			<!-- The grass spans the window; the characters stay within the text column -->
			<div class="relative h-8">
				<div aria-hidden="true" class="grass h-8"></div>
				<Playground characters={[uno, pikuniku]} />
			</div>
		</div>

		{#if data.posts.length > 0}
			<section aria-labelledby="writing-heading">
				<h2 id="writing-heading" class="mb-2 text-[15px] font-semibold">Writing</h2>
				<ul>
					{#each data.posts as post (post.slug)}
						<li class="border-b border-dream-teal last:border-b-0">
							<a
								href="/writing/{post.slug}"
								class="group flex flex-wrap gap-x-8 gap-y-1 py-5 no-underline"
							>
								<time datetime={post.date} class="w-30 text-[15px] text-dream-mint tabular-nums">
									{formatPostDate(post.date)}
								</time>
								<span class="min-w-70 flex-1">
									<span class="block text-xl font-medium group-hover:text-dream-mint">
										{post.title}
									</span>
									<span class="mt-1 block text-base text-dream-mint">{post.description}</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</SiteShell>

<style>
	.scenery {
		position: absolute;
		z-index: -1;
		/* Stands on the grass, with its bottom edge tucked just behind it */
		bottom: calc(var(--spacing) * 8 - 2px);
		/* The right edge of the window, the same way the grass spans it */
		right: calc(50% - 50vw);
		max-width: none;
		image-rendering: pixelated;
		pointer-events: none;
	}

	/* 16×16 pixel-art tile, repeated across and drawn at 2× with crisp pixels */
	.grass {
		background-image: url('/grass-tile.png');
		background-repeat: repeat-x;
		background-size: 32px 32px;
		image-rendering: pixelated;
		/* break out of the centered content column to span the whole window */
		width: 100vw;
		margin-inline: calc(50% - 50vw);
	}
</style>
