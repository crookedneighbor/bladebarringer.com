<script lang="ts">
	import { formatPostDate } from '#lib/posts.js';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';

	let { data } = $props();
	let Content = $derived(data.content);
</script>

<SiteShell>
	<article class="mx-auto max-w-2xl">
		<p class="text-[15px] text-zinc-600 tabular-nums">
			<time datetime={data.post.date}>{formatPostDate(data.post.date)}</time>
		</p>
		<h1 class="mt-3 text-4xl font-medium tracking-tight text-zinc-900 sm:text-5xl">
			{data.post.title}
		</h1>
		<div
			class="prose prose-zinc prose-a:decoration-orange-600 prose-a:decoration-2 prose-a:underline-offset-4 mt-10 max-w-none text-lg"
		>
			<Content />
		</div>
	</article>
</SiteShell>
