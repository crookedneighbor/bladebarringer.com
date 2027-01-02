<!--
	@component
	Something on the timeline that opens in place: a row with its name and dates, and the rest
	under it once it's clicked. A `<details>`, so it opens without any JavaScript too.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { editing, type List } from './editing.svelte.js';
	import { OPENING, ROW_INSET } from './measurements.js';
	import { PICKED } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		name,
		title = name,
		dates,
		list,
		height,
		stacks = true,
		outlined = false,
		icon,
		children
	}: {
		/** What it's called in the layout */
		name: string;
		/** What it's called on the page */
		title?: string;
		dates: string;
		/** The list it's in, if clicking it while editing opens it in the editor */
		list?: List;
		/** Its row's */
		height: number;
		/** Whether its row's taller where there's no room for its dates beside its name */
		stacks?: boolean;
		/** Has a border while it's closed, for the bigger things */
		outlined?: boolean;
		icon: Snippet;
		children: Snippet;
	} = $props();

	const view = getView();
	let open = $derived(view.isOpen(name));

	/** How far open it is. The timeline's laid out from it, so everything else moves along with it. */
	const openness = Tween.of(() => Number(open), {
		duration: () => (prefersReducedMotion.current ? 0 : OPENING),
		easing: cubicOut
	});
	$effect.pre(() => {
		view.openness[name] = openness.current;
	});
	/** Until it's all the way closed */
	let showing = $derived(open || openness.current > 0);

	function onclick(event: MouseEvent) {
		// Opened from here instead, so everything below moves in the same frame
		event.preventDefault();
		view.setOpen(name, !open);
	}

	/** For what opens it without a click, like finding some text that's in it */
	function ontoggle(event: Event & { currentTarget: HTMLDetailsElement }) {
		if (event.currentTarget.open !== showing) view.setOpen(name, event.currentTarget.open);
	}
</script>

<details
	open={showing}
	{ontoggle}
	class={['group @container text-dream-navy', view.picked === name && PICKED]}
	style:--open={view.measuredWidth === undefined ? undefined : openness.current}
	onclickcapture={list && view.picking(list, name)}
>
	<summary
		{onclick}
		class={[
			'flex cursor-pointer list-none items-center gap-3 border-2 bg-dream-navy text-dream-cream outline-offset-2 outline-dream-mint transition-colors duration-150 group-not-open:hover:border-dream-mint group-not-open:hover:text-dream-mint focus-visible:outline-2 motion-reduce:transition-none [&::-webkit-details-marker]:hidden',
			'group-open:border-dream-cream group-open:bg-dream-cream group-open:text-dream-navy',
			outlined ? 'border-dream-cream' : 'border-transparent'
		]}
		class:stacks
		style:--row="{height}px"
		style:padding-inline="{ROW_INSET - 2}px"
	>
		{@render icon()}
		<span
			class="flex min-w-0 flex-1 items-center justify-between gap-x-3 @max-[420px]:flex-col @max-[420px]:items-start"
		>
			<h3
				class={[
					'max-w-full truncate text-lg font-medium @max-[420px]:text-base @max-[420px]:leading-[19px]',
					// Over two lines, where the row's tall enough
					stacks && '@max-[420px]:line-clamp-2 @max-[420px]:whitespace-normal'
				]}
			>
				{title}
			</h3>
			<span class="shrink-0 text-[15px] @max-[420px]:text-[13px] @max-[420px]:leading-[17px]">
				{dates}
			</span>
		</span>
		<!-- A plus, or a minus once it's open -->
		<svg viewBox="0 0 12 12" class="size-3 shrink-0" aria-hidden="true">
			<path d="M0 6h12" stroke="currentColor" stroke-width="2" />
			<path d="M6 0v12" stroke="currentColor" stroke-width="2" class="group-open:hidden" />
		</svg>
	</summary>
	<!-- As much of it as there is to see so far, and all of it once it's open -->
	<div
		class="overflow-clip bg-dream-cream"
		style:height={showing && openness.current < 1
			? `${Math.round(openness.current * (view.bodies[name] ?? 0))}px`
			: undefined}
		inert={view.measuredWidth !== undefined && !open}
	>
		<div
			class={['px-5 pt-1.5 pb-5 sm:px-6', editing.on && list && 'cursor-pointer']}
			bind:offsetHeight={view.bodies[name]}
		>
			<div class="@container flex flex-col gap-1.5">
				{@render children()}
			</div>
		</div>
	</div>
</details>

<style>
	/* How far open it is, for what's in it to move along with. Only these without JavaScript. */
	details {
		--open: 0;
	}

	details[open] {
		--open: 1;
	}

	summary {
		height: var(--row);
	}

	/* ROW_STACKS and STACKED_ROW, for before the page has measured itself */
	@container (width < 420px) {
		.stacks {
			height: 64px;
		}
	}

	details[open] {
		background: var(--color-dream-cream);
	}

	/* Still laid out while it's closed, so there's the right room for it when it opens */
	details:not([open])::details-content {
		display: block;
		height: 0;
		overflow: clip;
		content-visibility: visible;
	}
</style>
