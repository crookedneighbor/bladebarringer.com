<script lang="ts">
	import { formatPostDate } from '#lib/posts.js';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import Playground from '#lib/components/Character/Playground.svelte';
	import { pikuniku, uno } from '#lib/components/Character/characters.js';

	let { data } = $props();

	let heading = $state<HTMLElement>();

	const linkClass =
		'underline decoration-dream-teal decoration-3 underline-offset-[6px] hover:text-dream-teal';
</script>

<SiteShell>
	{#snippet hero()}
		<!-- Isolated so the scenery can sit behind everything in it, but not behind the page -->
		<div class="relative isolate flex flex-col gap-16 sm:gap-18">
			<!-- A cyclops sitting on the grass, behind the text and the characters. The toe of
			     his nearer boot is where the characters' walk ends. -->
			<img
				src="/cyclops.png"
				alt=""
				width="602"
				height="327"
				class="scenery cyclops"
				data-testid="scenery"
			/>

			<h1
				bind:this={heading}
				class="text-[clamp(32px,3.9vw,52px)] leading-[1.18] font-medium tracking-[-0.02em]"
			>Hi, my name is <span data-pick>Blade</span>.<br /><br />

During the day, I <span data-pick>write software</span> for a
<a class={linkClass} href="https://splice.com" data-ledge>music technology company</a>. 
In my spare time, I help <a class={linkClass} href="https://magic.wizards.com/" data-ledge>Magic</a> players
<a class={linkClass} href="https://tagger.scryfall.com/" data-ledge>categorize artwork and cards</a>
and make 
<a class={linkClass} href="https://bladebarringer.itch.io/" data-ledge>
	very tiny games
</a>
with my <span data-pick>friends</span>.<br/>
Find me <a class={linkClass} href="https://bandcamp.com/crookedneighbor" data-ledge>listening to music</a>, reading <a class={linkClass} href="https://en.wikipedia.org/wiki/The_Unbeatable_Squirrel_Girl" data-ledge>Squirrel Girl</a> or playing <a class={linkClass} href="https://deltarune.com/" data-ledge>Deltarune</a>.</h1>

			<!-- The grass spans the window; the characters stay within the text column -->
			<div class="relative h-8">
				<div aria-hidden="true" class="grass h-8"></div>
				<!-- The cloud floats over the heading, down to the grass -->
				<Playground characters={[uno, pikuniku]} text={heading} />
			</div>
		</div>
	{/snippet}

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
</SiteShell>

<style>
	/* Scenery stands on the grass, behind the text and the characters */
	.scenery {
		position: absolute;
		z-index: -1;
		max-width: none;
		image-rendering: pixelated;
		pointer-events: none;
	}

	.cyclops {
		/* Sits on the grass, the rounded bottoms of his boots sunk a little into it. His hand
		   reaches lower than his boots, so it's tucked behind the grass. */
		bottom: calc(var(--spacing) * 8 - 13px);
		/* The toe of his nearer, lighter boot (94px in from the image's left edge) sits at
		   the right edge of the text column, as far as the characters can walk */
		left: calc(100% - 94px);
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
