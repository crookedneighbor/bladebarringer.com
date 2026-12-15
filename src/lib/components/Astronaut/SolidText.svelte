<script lang="ts">
	/**
	 * Text the drifting astronaut bounces off, and scatters if she crashes into
	 * it hard: each letter its own box, marked `data-solid` and `data-scatter`.
	 * Words stay whole, so lines still only break between them.
	 * Screen readers get the text as it is, not a letter at a time.
	 */
	let { text }: { text: string } = $props();

	/** Each word's letters, and the space that comes before it, if any */
	let words = $derived(
		text.split(' ').map((word, index) => ({ before: index > 0 ? ' ' : '', letters: [...word] }))
	);
</script>

<span class="sr-only">{text}</span>
<!-- prettier-ignore -->
<span aria-hidden="true">{#each words as word, w (w)}{word.before}<span class="whitespace-nowrap">{#each word.letters as letter, l (l)}<span class="inline-block" data-solid data-scatter>{letter}</span>{/each}</span>{/each}</span>
