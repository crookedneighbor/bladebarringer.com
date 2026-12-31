<script lang="ts">
	// Making a playlist's cover from its songs' artwork and its name: presets to
	// start from, and settings to adjust. The panel draws and saves it.
	import type { CardDrawing } from '#lib/playlists/card-drawing.svelte.js';
	import {
		COVER_AMOUNTS,
		COVER_CHOICES,
		COVER_LAYOUT_STARTS,
		COVER_RANGES,
		coverYear,
		presetsFor,
		settingsInUse,
		settingsThatCount,
		sideBySide,
		type CoverSettings
	} from '#lib/playlists/cover.js';
	import CoverPreset from './CoverPreset.svelte';
	import { fieldClass, hintClass, labelClass, outlineButton } from './editor-styles.js';

	let {
		cover = $bindable(),
		name,
		artwork,
		songs,
		drawing,
		original,
		unsaved
	}: {
		cover: CoverSettings | null;
		name: string;
		/** Every song's artwork, in order */
		artwork: string[];
		/** Every song's name, in the same order */
		songs: string[];
		drawing: CardDrawing;
		/** The playlist's image that isn't generated, and whether there is one */
		original: { image: string; exists: boolean };
		unsaved: boolean;
	} = $props();

	let presets = $derived(presetsFor(name));
	/** The settings that count for this playlist, which say what else can be adjusted */
	let used = $derived(cover && settingsInUse(cover, name));
	let counts = $derived(used && settingsThatCount(used));

	const same = (one: CoverSettings, other: CoverSettings) =>
		JSON.stringify(settingsInUse(one, name)) === JSON.stringify(settingsInUse(other, name));

	const amountLabels: Partial<Record<CoverSettings['overlap'], string>> = {
		turned: 'How far they turn',
		shifted: 'How far they shift',
		shrinking: 'How far they shrink',
		woven: 'How strong the weave is'
	};

	function generate() {
		if (
			original.exists &&
			!confirm(
				'This playlist already has a cover. Use a generated one in its place? The file you have stays where it is, and you can switch back.'
			)
		) {
			return;
		}
		const start = presets.find((preset) => preset.name === 'Split year') ?? presets[0];
		cover = { ...start.settings };
	}

	function shuffle() {
		if (cover) cover.shuffle = 1 + Math.floor(Math.random() * COVER_RANGES.shuffle.max);
	}
</script>

{#snippet choice(label: string, setting: keyof typeof COVER_CHOICES, without: string[] = [])}
	{#if cover && used && counts?.[setting]}
		<label class="flex flex-col gap-1">
			<span class={labelClass}>{label}</span>
			<select
				class={fieldClass}
				value={used[setting]}
				onchange={(event) => {
					if (!cover) return;
					cover = { ...cover, [setting]: event.currentTarget.value };
					if (setting === 'layout') Object.assign(cover, COVER_LAYOUT_STARTS[cover.layout]);
					if (setting === 'overlap') cover.amount = COVER_AMOUNTS[cover.overlap];
				}}
			>
				{#each Object.entries(COVER_CHOICES[setting]) as [value, text] (value)}
					{#if !without.includes(value)}
						<option {value}>{text}</option>
					{/if}
				{/each}
			</select>
		</label>
	{/if}
{/snippet}

{#snippet slider(label: string, setting: keyof typeof COVER_RANGES)}
	{#if cover && counts?.[setting]}
		<label class="flex flex-col gap-1">
			<span class={labelClass}>{label}</span>
			<input
				type="range"
				class="w-full accent-dream-mint"
				min={COVER_RANGES[setting].min}
				max={COVER_RANGES[setting].max}
				bind:value={cover[setting]}
			/>
		</label>
	{/if}
{/snippet}

<section class="flex flex-col gap-3" aria-labelledby="cover-heading">
	<h3 id="cover-heading" class="text-lg font-medium">Cover</h3>

	{#if !cover || !used}
		<button
			type="button"
			class="{outlineButton} self-start"
			disabled={artwork.length === 0}
			onclick={generate}
		>
			Generate Playlist Cover
		</button>
		<p class={hintClass}>Made from the songs’ artwork and the playlist’s name</p>
	{:else}
		{#if drawing.error}
			<p role="alert" class="border-2 border-dream-cream px-3 py-2">{drawing.error}</p>
		{/if}
		<canvas
			bind:this={drawing.canvas}
			class="aspect-square w-full border-2 border-dream-teal bg-dream-cream"
			aria-label="The playlist’s generated cover"
		></canvas>
		<p class={hintClass}>
			{unsaved ? 'Not saved yet. Saving makes it.' : 'Saved, and up to date.'}
		</p>

		<div class="grid grid-cols-3 gap-3" role="group" aria-label="Presets">
			{#each presets as preset (preset.name)}
				{@const settings = { ...preset.settings, shuffle: cover.shuffle }}
				<CoverPreset
					label={preset.name}
					cover={{ name, artwork, settings }}
					selected={same(settings, cover)}
					onclick={() => (cover = settings)}
				/>
			{/each}
		</div>

		<div class="flex flex-wrap gap-3">
			<button type="button" class={outlineButton} onclick={shuffle}>Shuffle songs</button>
			{#if cover.shuffle !== 0}
				<button type="button" class={outlineButton} onclick={() => cover && (cover.shuffle = 0)}>
					Playlist order
				</button>
			{/if}
		</div>

		<details class="flex flex-col">
			<summary class="cursor-pointer text-[15px] hover:text-dream-mint">Adjust</summary>
			<div class="mt-3 grid grid-cols-2 gap-x-4 gap-y-3.5">
				{@render choice('Layout', 'layout', coverYear(name) ? [] : ['year', 'years'])}
				{@render choice('Artwork', 'overlap')}
				{@render slider(amountLabels[used.overlap] ?? 'Amount', 'amount')}
				{@render choice('Strips go', 'direction')}
				{@render slider(cover.rows ? `Rows: ${cover.rows}` : 'Rows: automatic', 'rows')}
				{@render slider('Space between', 'gap')}
				{@render choice('Pattern', 'pattern')}
				{@render choice('Songs', 'grouping', [
					...(used.layout === 'year' ? [] : ['digits']),
					...(sideBySide(used) ? ['inks'] : [])
				])}
				{#if counts?.feature}
					<label class="flex flex-col gap-1">
						<span class={labelClass}>Featured song</span>
						<select class={fieldClass} bind:value={cover.feature}>
							<option value={0}>None</option>
							{#each songs as song, index (index)}
								<option value={index + 1}>{index + 1}. {song}</option>
							{/each}
						</select>
					</label>
				{/if}
				{@render choice('Title goes', 'place', used.layout === 'strip' ? ['middle'] : [])}
				{@render slider('Title height', 'titleHeight')}
				{@render slider('Title size', 'titleSize')}
				{@render choice('Lettering', 'lettering')}
				{@render choice('Background', 'background')}
				{@render choice('Tint', 'tint')}
				{@render slider('Fade', 'fade')}
				{@render choice('Border', 'border', [used.background])}
				{@render slider('Border width', 'borderWidth')}
				{@render slider('Contrast', 'contrast')}
				{@render slider('Color', 'saturation')}
				{#if used.layout === 'year'}
					<label class="flex items-center gap-2">
						<input type="checkbox" class="accent-dream-mint" bind:checked={cover.overlapDigits} />
						Overlap the digits
					</label>
				{/if}
				{#if counts?.outline}
					<label class="flex items-center gap-2">
						<input type="checkbox" class="accent-dream-mint" bind:checked={cover.outline} />
						Outline
					</label>
				{/if}
			</div>
		</details>

		<button
			type="button"
			class="self-start text-[14px] text-dream-mint underline hover:text-dream-cream"
			onclick={() => (cover = null)}
		>
			{original.exists ? 'Go back to the original cover' : 'Remove the generated cover'}
		</button>
	{/if}
</section>
