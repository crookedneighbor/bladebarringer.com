<!--
	@component
	A long project: a bar on its way down to where it started, then its card. Pointing at the
	bar opens the card early, over whatever's below it.
-->
<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { formatEntrySpan } from '#lib/timeline-helpers.js';
	import type { TimelineEntry } from '#lib/timeline.js';
	import CardBody from './CardBody.svelte';
	import { editing } from './editing.svelte.js';
	import { laneAt, stickAt, type Bar } from './layout.js';
	import { BAR, BAR_GAP, BAR_STICK, CARD_MIDDLE, DROP, HALF_GUTTER } from './measurements.js';
	import { CARD, cardClasses, cardEmphasis, FADE, markEmphasis, type Emphasis } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		entry,
		summary,
		bar
	}: {
		entry: TimelineEntry;
		/** Its summary, as HTML */
		summary?: string;
		bar: Bar;
	} = $props();

	const view = getView();
	let emphasis = $derived(view.emphasis(entry.name));
	let landed = $derived(view.isLanded(bar));
	let open = $derived(landed || view.focused === entry.name);

	/** Dimmed by its colors, not see-through, as things scroll by behind it */
	const barEmphasis: Record<Emphasis, string> = {
		rest: 'border-dream-cream text-dream-cream',
		lit: 'border-dream-mint text-dream-mint',
		dim: 'border-dream-teal text-dream-cream/40'
	};

	/** Moves it between its bar and where it lands, rather than having it vanish from one */
	const drop: Attachment<HTMLElement> = (node) => {
		let was: boolean | undefined;
		$effect(() => {
			// Not as the page loads, when it's only finding out how far down it is
			if (!Number.isFinite(view.scrolled)) return;
			const moved = was !== undefined && was !== landed;
			was = landed;
			if (!moved || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

			const stuck = view.scrolled + stickAt(bar);
			const riding = Math.min(Math.max(stuck, bar.top), bar.start);
			const from = landed ? riding - bar.start : bar.start - riding;
			const timing = { duration: DROP, easing: 'ease-in-out' };
			// Added to any that's still going, so turning back partway doesn't make it jump
			node.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], {
				...timing,
				composite: 'add'
			});
			// In front of what it passes
			node.animate([{ zIndex: 50 }, { zIndex: 50 }], timing);
		});
	};
</script>

<!-- From where it ended down to where it started. While it's a bar it's in front of everything,
     which all scrolls by behind it. -->
<div
	class={['place pointer-events-none absolute right-0', !landed && (open ? 'z-[52]' : 'z-50')]}
	style:top="{bar.top}px"
	style:height="{bar.start + BAR - bar.top}px"
	style:left={view.across(entry.kind).left}
	{@attach drop}
>
	<!-- Always a bar's height, so it stays put as the card opens out of the bottom of it -->
	<div
		class={['place', landed ? 'absolute inset-x-0 bottom-0' : 'sticky']}
		style:top={landed ? undefined : `${stickAt(bar)}px`}
		style:height="{BAR}px"
	>
		<!-- Joins it to its line, wherever it is along it -->
		<span
			aria-hidden="true"
			class={['extra absolute right-full h-0.5', FADE, markEmphasis[emphasis]]}
			style:top="{(landed ? CARD_MIDDLE : BAR / 2) - 1}px"
			style:width="{HALF_GUTTER - laneAt(bar)}px"
		></span>
		<article
			class={[
				'pointer-events-auto absolute inset-x-0 top-0 overflow-clip transition-[height,opacity] duration-200 motion-reduce:transition-none',
				open && cardEmphasis[emphasis],
				editing.on && 'cursor-pointer'
			]}
			style:height="{open ? view.cardHeight(entry) : BAR}px"
			style:box-shadow={landed
				? undefined
				: // Hides what's going by in the gap above it
					`0 -${bar.row === 0 ? BAR_STICK : BAR_GAP}px var(--color-dream-navy)`}
			{...view.pointing(entry.name, { list: 'timeline', tappable: true })}
		>
			<div class={[CARD, cardClasses[entry.kind]]} bind:offsetHeight={view.heights[entry.name]}>
				<CardBody {entry} {summary} />
			</div>
			<!-- Covers the top of the card until it's open. The card says all this, so it's only for
			     show. -->
			<div
				aria-hidden="true"
				class={[
					'extra absolute inset-x-0 top-0 flex items-center gap-3 border-2 bg-dream-navy px-3',
					FADE,
					barEmphasis[emphasis],
					open && 'pointer-events-none opacity-0'
				]}
				style:height="{BAR}px"
			>
				{#if entry.logo}
					<span class="grid size-7 shrink-0 place-items-center bg-dream-cream">
						<img src={entry.logo} alt="" class="size-6 object-contain" />
					</span>
				{/if}
				<span class="truncate text-lg font-medium">{entry.name}</span>
				<span class="ml-auto shrink-0 text-[15px] opacity-70">{formatEntrySpan(entry)}</span>
			</div>
		</article>
	</div>
</div>
