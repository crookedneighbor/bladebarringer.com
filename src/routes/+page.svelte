<script lang="ts">
	import { formatPostDate } from '#lib/posts.js';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();

	const linkClass =
		'underline decoration-dream-mint decoration-3 underline-offset-[6px] hover:text-dream-mint';
</script>

<SiteShell>
	<div class="flex flex-col gap-16 sm:gap-18">
		<h1 class="text-[clamp(32px,3.9vw,52px)] leading-[1.18] font-medium tracking-[-0.02em]">
			Hi, I'm Blade. I write software for Magic players at
			<a class={linkClass} href="https://github.com/scryfall">Scryfall</a>, make
			<a class={linkClass} href="https://bladebarringer.itch.io/">tiny games in three hours</a>
			with friends, and buy far too many
			<a class={linkClass} href="https://bandcamp.com/crookedneighbor">records on Bandcamp</a>.
		</h1>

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
