<script lang="ts">
	import { formatPostDate } from '#lib/posts.js';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();
	let Content = $derived(data.content);
</script>

<SiteShell>
	<article class="mx-auto max-w-2xl">
		<p class="text-[15px] text-dream-mint tabular-nums">
			<time datetime={data.post.date}>{formatPostDate(data.post.date)}</time>
		</p>
		<h1 class="mt-3 text-4xl font-medium tracking-tight text-dream-cream sm:text-5xl">
			{data.post.title}
		</h1>
		<div
			class="prose prose-dream prose-a:decoration-dream-mint prose-a:decoration-3 prose-a:underline-offset-4 mt-10 max-w-none text-lg"
		>
			<Content />
		</div>
	</article>
</SiteShell>
