<script lang="ts">
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { AchievementTracker } from './achievementTracker.svelte';

	let { tracker }: { tracker: AchievementTracker } = $props();

	/** How long each toast stays up, in milliseconds */
	const TOAST_TIME = 7000;
	/** How long a toast takes to slide up and fade away at the end, in seconds */
	const LEAVE_TIME = 0.4;
	/** How many show at once: any more wait their turn */
	const MOST = 3;

	let shown = $derived(tracker.toasts.slice(0, MOST));

	// Each toast leaves on its own, once it's been up long enough
	let timers: Record<number, ReturnType<typeof setTimeout>> = {};
	$effect(() => {
		for (const toast of shown) {
			timers[toast.id] ??= setTimeout(() => {
				delete timers[toast.id];
				tracker.dismiss(toast.id);
			}, TOAST_TIME);
		}
	});
	$effect(() => () => {
		Object.values(timers).forEach(clearTimeout);
		timers = {};
	});
</script>

<!-- Read out as each one arrives -->
<ol class="toasts" role="status" aria-live="polite" data-testid="achievement-toasts">
	{#each shown as toast (toast.id)}
		<li
			class="toast"
			class:secret={toast.achievement.secret}
			data-testid="achievement-toast"
			style:animation-duration="0.24s, {LEAVE_TIME}s"
			style:animation-delay="0s, {TOAST_TIME / 1000 - LEAVE_TIME}s"
			animate:flip={{ duration: prefersReducedMotion.current ? 0 : 200 }}
		>
			<span class="star" aria-hidden="true">★</span>
			<span class="text">
				{#if toast.achievement.secret}
					<span class="label">Secret achievement<span class="sr-only">:</span></span>
				{:else}
					<span class="label">Achievement<span class="sr-only">:</span></span>
				{/if}
				<span class="title">{toast.achievement.title}</span>
				<span class="description">
					{toast.achievement.description}<span class="sr-only">.</span>
				</span>
			</span>
		</li>
	{/each}
</ol>

<style>
	/* Stacked in the top right of the playground, newest at the bottom */
	.toasts {
		position: absolute;
		top: 12px;
		right: 0;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
		max-width: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
		pointer-events: none;
	}

	.toast {
		display: flex;
		align-items: center;
		gap: 8px;
		/* Long descriptions wrap rather than stretching across the text */
		max-width: min(100%, 22rem);
		padding: 6px 12px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		/* Slides in from the right in a few chunky steps, to suit the pixel art,
		   and slides up and fades away before it goes */
		animation-name: toast-in, toast-out;
		animation-timing-function: steps(4, end), steps(5, end);
		animation-fill-mode: both, forwards;
	}

	/* Secret ones stand out, as they do in the book */
	.toast.secret {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	.toast.secret .star,
	.toast.secret .label {
		color: var(--color-dream-mint);
	}

	.star {
		flex-shrink: 0;
		color: var(--color-dream-teal);
		font-size: 18px;
		line-height: 1;
	}

	.text {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.25;
	}

	.label {
		color: var(--color-dream-teal);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.title {
		font-size: 15px;
		font-weight: 600;
	}

	.description {
		margin-top: 2px;
		font-size: 13px;
	}

	@keyframes toast-in {
		0% {
			opacity: 0;
			transform: translateX(24px);
		}
		100% {
			opacity: 1;
			transform: translateX(0);
		}
	}

	@keyframes toast-out {
		0% {
			opacity: 1;
			transform: translateY(0);
		}
		100% {
			opacity: 0;
			transform: translateY(-16px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.toast {
			animation: none;
		}
	}
</style>
