<script lang="ts">
	import TrackEditor from './TrackEditor.svelte';

	let { data, form } = $props();
</script>

<!-- A new editor for each song, so moving to the next one starts from its file -->
{#key data.track.slug}
	<TrackEditor {data} message={form?.message} />
{/key}
