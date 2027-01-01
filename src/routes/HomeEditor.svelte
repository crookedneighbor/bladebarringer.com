<script lang="ts">
	// Editing the home page right on it, on the dev server only. A button turns it on; then
	// clicking any of its words goes to their field in a panel down the side, the page follows
	// along as they're edited, and they're all saved into the file at once.
	import { onMount, tick } from 'svelte';
	import type { HomeContent } from '#lib/home.js';
	import { editing, fieldID, partNames, type Part } from './editing.svelte.js';
	import {
		fieldClass,
		hintClass,
		labelClass,
		outlineButton,
		saveButton
	} from './playlists/[id]/editor-styles.js';

	let {
		file,
		playlists
	}: {
		/** What's in the file, to start editing from */
		file: HomeContent;
		/** The ones that go beside the years */
		playlists: { year: string; title: string; permalink: string }[];
	} = $props();

	/** The logos there are to pick from */
	let logos = $state<string[]>([]);

	onMount(() => {
		// Still going from before the page hot reloaded, or the tab reloaded
		if (!editing.on && editing.remembered) editing.start(file);
	});

	$effect(() => {
		if (!editing.on || logos.length > 0) return;
		fetch('/timeline/edit')
			.then((response) => response.json())
			.then((result) => (logos = result.logos))
			.catch(() => {});
	});

	// Room down the side of the page for the panel
	$effect(() => {
		document.documentElement.classList.toggle('home-editing', editing.on);
		return () => document.documentElement.classList.remove('home-editing');
	});

	function toggle() {
		if (!editing.on) {
			editing.start(file);
			return;
		}
		if (editing.changes.length > 0 && !confirm('Stop editing, and lose what isn’t saved?')) return;
		editing.stop();
	}

	let years = $derived(editing.draft?.years.map(({ year }) => year) ?? []);
	/** The year typed in to add, or else the one after the newest */
	let typedYear = $state('');
	let newYear = $derived(
		typedYear.trim() || String(years[0] ? Number(years[0]) + 1 : new Date().getFullYear())
	);
	let canAdd = $derived(/^\d{4}$/.test(newYear) && !years.includes(newYear));

	async function addYear(event: SubmitEvent) {
		event.preventDefault();
		if (!canAdd) return;
		const year = newYear;
		editing.addYear(year);
		typedYear = '';
		await tick();
		document.getElementById(fieldID(year))?.focus();
	}

	function deleteYear(year: string, title: string) {
		if (!title.trim() || confirm(`Delete ${year} from the home page?`)) editing.deleteYear(year);
	}

	/** Clicking some words on the page goes to their field, rather than where they link to */
	function onclickcapture(event: MouseEvent) {
		if (!editing.on || !(event.target instanceof Element)) return;
		const part = event.target.closest<HTMLElement>('[data-edit]')?.dataset.edit;
		const field = part && document.getElementById(fieldID(part));
		if (!field) return;
		event.preventDefault();
		event.stopPropagation();
		field.focus();
		field.scrollIntoView({ block: 'center' });
	}

	function onkeydown(event: KeyboardEvent) {
		if (editing.on && event.key === 's' && (event.metaKey || event.ctrlKey)) {
			event.preventDefault();
			editing.save();
		}
	}

	function onbeforeunload(event: BeforeUnloadEvent) {
		if (editing.on && editing.changes.length > 0) event.preventDefault();
	}

	/** What's wrong now, or else what the last save was turned down for */
	let shownProblems = $derived(
		editing.problems.length > 0 ? editing.problems : editing.saveProblems
	);
</script>

<svelte:window {onclickcapture} {onkeydown} {onbeforeunload} />

{#snippet line(part: Part, hint?: string)}
	{#if editing.draft}
		<label class="flex flex-col gap-1">
			<span class={labelClass}>{partNames[part]}</span>
			{#if hint}<span class={hintClass}>{hint}</span>{/if}
			<input id={fieldID(part)} class={fieldClass} bind:value={editing.draft[part]} />
		</label>
	{/if}
{/snippet}

<button
	type="button"
	class="editor-toggle"
	aria-pressed={editing.on}
	data-testid="home-editor-toggle"
	onclick={toggle}
>
	{editing.on ? 'Stop editing' : 'Edit home page'}
</button>

{#if editing.on && editing.draft}
	<aside
		aria-label="Editing the home page"
		class="fixed inset-y-0 right-0 z-[900] flex w-[26rem] flex-col border-l-2 border-dream-teal bg-dream-navy text-dream-cream shadow-[-8px_0_24px_rgb(0_0_0/0.4)]"
	>
		<header class="flex flex-col gap-1 border-b-2 border-dream-teal px-5 py-4">
			<h2 class="text-xl font-medium">Editing the home page</h2>
			<p class={hintClass}>
				Click any words on the page to go to them here. The characters are away until you stop.
			</p>
		</header>

		<div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
			{@render line('heading')}
			<label class="flex flex-col gap-1">
				<span class={labelClass}>{partNames.intro}</span>
				<span class={hintClass}>
					Markdown: [links](https://…) are ledges to stand on, and the letters of ==a word== can be
					picked up, here and in the heading
				</span>
				<textarea
					id={fieldID('intro')}
					class="{fieldClass} min-h-72 leading-relaxed"
					bind:value={editing.draft.intro}></textarea>
			</label>
			{@render line('timelineCaption')}
			{@render line('playlistsCaption')}

			<form class="flex flex-col gap-1 border-t-2 border-dream-teal/50 pt-3" onsubmit={addYear}>
				<label class={labelClass} for="home-new-year">Add a year</label>
				<span class={hintClass}>
					It doesn’t need a playlist. If it gets one, that goes beside it.
				</span>
				<div class="flex gap-2">
					<input
						id="home-new-year"
						class={fieldClass}
						inputmode="numeric"
						maxlength="4"
						placeholder={newYear}
						bind:value={typedYear}
					/>
					<button type="submit" class="{outlineButton} shrink-0" disabled={!canAdd}>
						Add {newYear}
					</button>
				</div>
			</form>

			{#each editing.draft.years as note (note.year)}
				{@const playlist = playlists.find(({ year }) => year === note.year)}
				<fieldset class="flex flex-col gap-2 border-t-2 border-dream-teal/50 pt-3">
					<legend class="sr-only">{note.year}</legend>
					<div class="flex items-baseline justify-between gap-3">
						<span class="text-lg font-semibold text-dream-mint">{note.year}</span>
						<div class="flex items-baseline gap-4 text-[14px]">
							{#if playlist}
								<a href={playlist.permalink} class="underline hover:text-dream-mint">
									{playlist.title}
								</a>
							{/if}
							<button
								type="button"
								class="text-dream-cream/70 hover:text-dream-mint"
								aria-label="Delete {note.year}"
								onclick={() => deleteYear(note.year, note.title)}
							>
								Delete
							</button>
						</div>
					</div>
					<input
						id={fieldID(note.year)}
						class={fieldClass}
						aria-label="Title"
						placeholder="What I was working on"
						bind:value={note.title}
					/>
					<textarea
						class="{fieldClass} min-h-20 leading-relaxed"
						aria-label="Text"
						placeholder="A line more about it"
						bind:value={note.text}></textarea>
					<div class="flex items-center gap-2">
						<input
							class={fieldClass}
							aria-label="Logo, a file in static/timeline-logos"
							placeholder="Logo, in static/timeline-logos"
							list="home-logos"
							bind:value={note.logo}
						/>
						{#if note.logo}
							<img
								src={note.logo}
								alt=""
								class="size-10 shrink-0 border-2 border-dream-teal bg-dream-cream object-contain"
							/>
						{/if}
					</div>
				</fieldset>
			{/each}

			<div class="border-t-2 border-dream-teal/50 pt-3">
				{@render line('digLink', 'The year the timeline goes back to comes after it')}
			</div>
		</div>

		<footer class="flex flex-col gap-3 border-t-2 border-dream-teal px-5 py-4">
			{#if shownProblems.length > 0}
				<ul
					role="alert"
					class="flex max-h-32 flex-col gap-1 overflow-y-auto border-2 border-dream-cream px-3 py-2 text-[14px]"
				>
					{#each shownProblems as problem (problem)}
						<li>{problem}</li>
					{/each}
				</ul>
			{/if}
			<div class="flex items-center justify-between gap-3">
				<span class="text-[14px] text-dream-cream/70">
					{#if editing.changes.length === 0}
						Saved
					{:else}
						Not saved: {editing.changes.join(', ')}
					{/if}
				</span>
				<div class="flex shrink-0 gap-2">
					<button
						type="button"
						class={outlineButton}
						disabled={editing.changes.length === 0 || editing.saving}
						onclick={() => confirm('Throw away what isn’t saved?') && editing.discard()}
					>
						Discard
					</button>
					<button
						type="button"
						class={saveButton}
						disabled={editing.saving || editing.problems.length > 0 || editing.changes.length === 0}
						title="⌘S"
						onclick={() => editing.save()}
					>
						{editing.saving ? 'Saving…' : 'Save'}
					</button>
				</div>
			</div>
		</footer>

		<datalist id="home-logos">
			{#each logos as logo (logo)}
				<option value={logo}></option>
			{/each}
		</datalist>
	</aside>
{/if}

<style>
	/* Like the debug menu, out of the way down the bottom left */
	.editor-toggle {
		position: fixed;
		bottom: 12px;
		left: 12px;
		z-index: 1000;
		padding: 6px 10px;
		border: 2px solid var(--color-dream-navy);
		border-radius: 6px;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font:
			600 13px/1.4 ui-monospace,
			monospace;
		cursor: pointer;
	}

	.editor-toggle:hover,
	.editor-toggle[aria-pressed='true'] {
		background: var(--color-dream-navy);
		border-color: var(--color-dream-cream);
		color: var(--color-dream-cream);
	}

	/* Room for the panel, so it covers none of the page */
	:global(html.home-editing) {
		padding-right: 26rem;
	}

	/* What can be clicked to edit it */
	:global(html.home-editing [data-edit]) {
		cursor: pointer;
	}

	:global(html.home-editing [data-edit]:hover) {
		outline: 2px dashed var(--color-dream-teal);
		outline-offset: 6px;
	}
</style>
