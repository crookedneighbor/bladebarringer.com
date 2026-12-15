<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let saving = $state(false);
	let justSaved = $state(false);
	let preview: HTMLIFrameElement;

	let done = $derived(
		data.tracks.filter((track) => track.hasBlurb && (track.hasSharedLines || !track.hasLyrics))
			.length
	);

	const fieldClass =
		'w-full border-2 border-dream-teal bg-dream-navy px-3 py-2 text-base text-dream-cream placeholder:text-dream-cream/40 focus:border-dream-mint focus:outline-none';
	const labelClass = 'text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase';
</script>

<div
	class="grid h-screen grid-cols-[minmax(420px,1fr)_minmax(0,1.1fr)] grid-rows-[minmax(0,1fr)] bg-dream-navy text-dream-cream"
>
	<div class="flex min-h-0 flex-col gap-10 overflow-y-auto px-6 py-6">
		<form
			method="POST"
			class="flex flex-col gap-4"
			use:enhance={() => {
				saving = true;
				return async ({ result, update }) => {
					saving = false;
					if (result.type === 'success') {
						justSaved = true;
						setTimeout(() => (justSaved = false), 1500);
						preview.contentWindow?.location.reload();
					}
					await update({ reset: false });
				};
			}}
		>
			<div class="flex items-center justify-between gap-4">
				<h1 class="text-3xl font-medium">Playlist</h1>
				<button
					class="min-w-24 bg-dream-mint px-4 py-1.5 font-semibold text-dream-navy hover:bg-dream-cream disabled:opacity-50"
					disabled={saving}
				>
					{#if saving}
						Saving…
					{:else if justSaved}
						Saved ✓
					{:else}
						Save
					{/if}
				</button>
			</div>
			{#if form?.message}
				<p role="alert" class="border-2 border-dream-cream px-3 py-2">{form.message}</p>
			{/if}
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Name</span>
				<input name="name" class={fieldClass} value={data.playlist.name} required />
				<span class="text-[14px] text-dream-cream/70">
					"2024 - Patterns in Repeat" shows as the year over the title "Patterns in Repeat"
				</span>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Description</span>
				<input
					name="description"
					class={fieldClass}
					value={data.playlist.description === 'TODO' ? '' : data.playlist.description}
					placeholder="One line, for the playlists page and link previews"
				/>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Intro</span>
				<textarea
					name="intro"
					class="{fieldClass} min-h-48 leading-relaxed"
					placeholder="Markdown, shown under the title"
					value={data.intro}></textarea>
			</label>
		</form>

		<section class="flex flex-col gap-3" aria-labelledby="songs-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h2 id="songs-heading" class="text-xl font-medium">Songs</h2>
				<span class="text-[15px] text-dream-mint">{done} of {data.tracks.length} done</span>
			</div>
			<ol class="flex flex-col border-t-2 border-dream-teal">
				{#each data.tracks as track (track.slug)}
					<li class="border-b border-dream-teal/50">
						<a
							href="/tools/playlist-editor/{data.playlist.id}/{track.slug}"
							class="flex items-center gap-3 px-1 py-2 hover:bg-dream-cream/5"
						>
							<span class="w-6 text-right text-dream-teal">{track.number}</span>
							<img src={track.img} alt="" width="40" height="40" class="size-10 object-cover" />
							<span class="flex min-w-0 flex-1 flex-col">
								<span class="truncate">{track.name}</span>
								<span class="truncate text-[14px] text-dream-mint">{track.artist}</span>
							</span>
							<span class="flex shrink-0 gap-1.5 text-[12px] font-semibold uppercase">
								<span
									class={[
										'px-1.5 py-0.5',
										track.hasBlurb
											? 'bg-dream-mint text-dream-navy'
											: 'border border-dream-teal text-dream-teal'
									]}
								>
									Blurb
								</span>
								{#if track.hasLyrics}
									<span
										class={[
											'px-1.5 py-0.5',
											track.hasSharedLines
												? 'bg-dream-mint text-dream-navy'
												: 'border border-dream-teal text-dream-teal'
										]}
									>
										Lines
									</span>
								{:else}
									<span
										class="border border-dashed border-dream-teal px-1.5 py-0.5 text-dream-teal"
									>
										No lyrics
									</span>
								{/if}
							</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>
	</div>

	<iframe
		bind:this={preview}
		src={data.playlist.permalink}
		title="Preview of the playlist's page"
		class="h-full w-full border-l-2 border-dream-teal bg-dream-cream"
	></iframe>
</div>
