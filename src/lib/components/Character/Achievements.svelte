<script lang="ts" module>
	/** A tab of the sticker book: you, or one of the characters, with their sprite as its icon */
	export type Owner = {
		name: string;
		label: string;
		icon?: { src: string; width: number; height: number; size: string };
	};
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { ACHIEVEMENTS, hasPlayerAchievement, stickersFor } from './achievements';
	import type { AchievementTracker } from './achievementTracker.svelte';

	let {
		tracker,
		owners,
		open = $bindable(false)
	}: { tracker: AchievementTracker; owners: Owner[]; open?: boolean } = $props();

	/** How long each toast stays up, in milliseconds (the bubble over their head, in Playground) */
	const TOAST_TIME = 4000;
	const id = $props.id();

	// One toast at a time: the next shows once this one's gone
	let toast = $derived(tracker.toasts[0]);
	let found = $derived(tracker.earned.length);
	// Achievements are a surprise: the book only turns up once the player's earned one
	let revealed = $derived(hasPlayerAchievement(tracker.earned));
	let tab = $state(0);
	let page = $derived(stickersFor(owners[tab]?.name ?? '', tracker.earned));
	let dialog = $state<HTMLDialogElement>();
	let tabs = $state<HTMLButtonElement[]>([]);
	/** Whether the clear button is asking to be sure, since clearing can't be undone */
	let confirming = $state(false);
	let confirmButton = $state<HTMLButtonElement>();
	let clearButton = $state<HTMLButtonElement>();

	// Ask afresh each time the book opens
	$effect(() => {
		if (!open) {
			confirming = false;
		}
	});

	// Move focus to the confirm button once it shows, so the keyboard follows
	$effect(() => {
		if (confirming) {
			confirmButton?.focus();
		}
	});

	/** Changed their mind: back to the clear button, keeping the keyboard where it was */
	async function keep() {
		confirming = false;
		await tick();
		clearButton?.focus();
	}

	/** Forget every achievement; the book and its counter hide until one's earned again */
	function clearAll() {
		tracker.clear();
		confirming = false;
		open = false;
	}

	$effect(() => {
		if (!toast) {
			return;
		}
		const shown = toast.id;
		const timer = setTimeout(() => tracker.dismiss(shown), TOAST_TIME);
		return () => clearTimeout(timer);
	});

	// Open and close the dialog to match `open`, as a modal so the page behind can't be used
	$effect(() => {
		if (!dialog) {
			return;
		}
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	});

	/** Left and right arrows move between the tabs, as in any tab list */
	function onTabKey(event: KeyboardEvent) {
		const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
		const step = steps[event.key];
		if (!step) {
			return;
		}
		event.preventDefault();
		tab = (tab + step + owners.length) % owners.length;
		tabs[tab]?.focus();
	}
</script>

{#if revealed}
	<button
		class="counter"
		type="button"
		aria-haspopup="dialog"
		aria-label="Achievements: {found} of {ACHIEVEMENTS.length} found"
		data-testid="achievement-counter"
		onclick={() => (open = true)}
	>
		★ {found} / {ACHIEVEMENTS.length}
	</button>
{/if}

<dialog
	bind:this={dialog}
	class="book"
	aria-labelledby="{id}-title"
	data-testid="sticker-book"
	onclose={() => (open = false)}
	onclick={(event) => {
		// A click on the backdrop, outside the book, closes it
		if (event.target === dialog) {
			open = false;
		}
	}}
>
	<div class="header">
		<h2 id="{id}-title">Sticker book</h2>
		<button class="close" type="button" aria-label="Close" onclick={() => (open = false)}>×</button>
	</div>
	<div class="tabs" role="tablist" aria-label="Whose stickers">
		{#each owners as owner, index (owner.name)}
			<button
				bind:this={tabs[index]}
				class="tab"
				type="button"
				role="tab"
				id="{id}-tab-{index}"
				aria-selected={tab === index}
				aria-controls="{id}-page"
				tabindex={tab === index ? 0 : -1}
				onclick={() => (tab = index)}
				onkeydown={onTabKey}
			>
				{#if owner.icon}
					<span
						class="icon"
						aria-hidden="true"
						style:width="{owner.icon.width}px"
						style:height="{owner.icon.height}px"
						style:background-image="url('{owner.icon.src}')"
						style:background-size={owner.icon.size}
					></span>
				{:else}
					<span aria-hidden="true">★</span>
				{/if}
				{owner.label}
			</button>
		{/each}
	</div>
	<div class="page" role="tabpanel" id="{id}-page" aria-labelledby="{id}-tab-{tab}">
		{#if page.found.length === 0 && page.hidden === 0}
			<p class="empty">Nothing here yet.</p>
		{:else}
			<ul class="stickers">
				{#each page.found as achievement, index (achievement.id)}
					<li class="sticker" style:rotate="{index % 2 ? 1.5 : -2}deg">
						<svg width="28" height="28" viewBox="0 0 9 9" aria-hidden="true">
							<path d="M4 0h1v2h1v1h3v1H8v1H7v1h1v3H7V8H6V7H3v1H2v1H1V6h1V5H1V4H0V3h3V2h1z" />
						</svg>
						<strong>{achievement.title}</strong>
						<span>{achievement.description}</span>
					</li>
				{/each}
				{#each { length: page.hidden }, index (index)}
					<li class="sticker missing" aria-label="Not found yet">?</li>
				{/each}
			</ul>
		{/if}
	</div>
	<div class="footer">
		<p class="summary">
			{found} of {ACHIEVEMENTS.length} found.{found < ACHIEVEMENTS.length
				? ' The rest are a surprise.'
				: ''}
		</p>
		{#if confirming}
			<div class="confirm" role="group" aria-label="Clear every achievement?">
				<span>Clear them all?</span>
				<button
					bind:this={confirmButton}
					class="clear danger"
					type="button"
					data-testid="confirm-clear"
					onclick={clearAll}
				>
					Clear
				</button>
				<button class="clear" type="button" onclick={keep}>Keep</button>
			</div>
		{:else}
			<button
				bind:this={clearButton}
				class="clear"
				type="button"
				data-testid="clear-achievements"
				onclick={() => (confirming = true)}
			>
				Clear achievements
			</button>
		{/if}
	</div>
</dialog>

<div class="sr-only" aria-live="polite">
	{toast ? `Achievement: ${toast.achievement.title}. ${toast.achievement.description}.` : ''}
</div>

<style>
	/* At the right end of the grass, once something's been found */
	.counter {
		position: absolute;
		top: 50%;
		right: 6px;
		min-height: 28px;
		padding: 2px 10px;
		border: 2px solid var(--color-dream-cream);
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 12px;
		line-height: 1.4;
		cursor: pointer;
		transform: translateY(-50%);
	}

	.counter:hover,
	.counter:focus-visible {
		background: var(--color-dream-teal);
	}

	/* A pixel sticker book: cream pages, navy ink, a hard drop shadow */
	.book {
		/* Centred on the screen: Tailwind's reset takes away a dialog's own margins */
		margin: auto;
		width: min(480px, calc(100vw - 32px));
		box-sizing: border-box;
		padding: 20px 22px 22px;
		border: 4px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		box-shadow: 6px 6px 0 0 var(--color-dream-navy);
		color: var(--color-dream-navy);
	}

	.book[open] {
		display: flex;
		flex-direction: column;
		gap: 16px;
		animation: book-in 0.2s steps(3, end) both;
	}

	.book::backdrop {
		background: color-mix(in oklab, var(--color-dream-navy) 45%, transparent);
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	h2 {
		margin: 0;
		font-size: 22px;
		font-weight: 700;
	}

	.close {
		width: 36px;
		height: 36px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font-size: 20px;
		line-height: 1;
		cursor: pointer;
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		border-bottom: 3px solid var(--color-dream-navy);
	}

	.tab {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 10px;
		border: 3px solid var(--color-dream-navy);
		border-bottom: none;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.tab[aria-selected='true'] {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	.icon {
		background-position: 0 0;
		background-repeat: no-repeat;
		image-rendering: pixelated;
	}

	.stickers {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.sticker {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 150px;
		box-sizing: border-box;
		padding: 10px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-mint);
		font-size: 12px;
		line-height: 1.3;
		text-align: center;
	}

	.sticker strong {
		font-size: 14px;
		line-height: 1.2;
	}

	.sticker svg {
		fill: var(--color-dream-navy);
		shape-rendering: crispEdges;
	}

	.missing {
		border-style: dashed;
		border-color: var(--color-dream-teal);
		background: none;
		color: var(--color-dream-teal);
		font-size: 40px;
		font-weight: 700;
	}

	.footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
	}

	.confirm {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		font-weight: 600;
	}

	.clear {
		min-height: 36px;
		padding: 0 12px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}

	.clear:hover,
	.clear:focus-visible {
		background: var(--color-dream-mint);
	}

	.danger {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	.danger:hover,
	.danger:focus-visible {
		background: var(--color-dream-teal);
	}

	.empty,
	.summary {
		margin: 0;
		font-size: 14px;
	}

	@keyframes book-in {
		0% {
			opacity: 0;
			transform: translateY(8px);
		}
		100% {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.book[open] {
			animation: none;
		}
	}

	@media (max-width: 480px) {
		.stickers {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
