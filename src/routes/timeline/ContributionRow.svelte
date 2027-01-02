<!--
	@component
	A smaller contribution: a line with a GitHub mark, saying what it was when pointed at
-->
<script lang="ts">
	import { formatContribution } from '#lib/timeline-helpers.js';
	import type { Contribution } from '#lib/timeline.js';
	import { CONTRIBUTION_ROW, GAME_ICON } from './measurements.js';
	import { FADE, lineClasses, MARKDOWN } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		contribution,
		summary,
		top
	}: {
		contribution: Contribution;
		/** As HTML for its popover, and as text for a screen reader */
		summary: { html: string; text: string };
		top: number;
	} = $props();

	const view = getView();
</script>

<li
	class={['absolute', view.focused === contribution.name && 'z-40']}
	style:top="{top}px"
	style:left={view.across().left}
	style:right="0"
	{...view.pointing(contribution.name, { list: 'contributions' })}
>
	<a
		href={contribution.href}
		target="_blank"
		rel="noreferrer"
		class={[
			'group flex items-center gap-2.5 outline-dream-cream focus-visible:outline-2',
			FADE,
			lineClasses[view.lineEmphasis(contribution.name)]
		]}
		style:height="{CONTRIBUTION_ROW}px"
	>
		<svg
			viewBox="0 0 16 16"
			class="shrink-0 transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 motion-reduce:transition-none"
			style:width="{GAME_ICON - 2}px"
			style:height="{GAME_ICON - 2}px"
			aria-hidden="true"
		>
			<path
				fill="currentColor"
				d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
			/>
		</svg>
		<span class="truncate text-lg font-medium">{contribution.name}</span>
		<span class="shrink-0 text-[15px] opacity-70">
			{formatContribution(contribution)}
		</span>
		<span class="sr-only">: {summary.text}</span>
	</a>

	{#if view.focused === contribution.name}
		<p
			aria-hidden="true"
			class={[
				MARKDOWN,
				'absolute left-8 w-80 max-w-[calc(100%-2rem)] border-2 border-dream-navy bg-dream-cream px-4 py-3 leading-snug text-dream-navy shadow-[0_8px_24px_rgb(0_0_0/0.5)]'
			]}
			style:top="{CONTRIBUTION_ROW - 2}px"
		>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, rendered at build -->
			{@html summary.html}
		</p>
	{/if}
</li>
