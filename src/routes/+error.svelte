<script lang="ts">
	import { page } from '$app/state';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import DriftingAstronaut from '#lib/components/Astronaut/DriftingAstronaut.svelte';
	import SolidText from '#lib/components/Astronaut/SolidText.svelte';

	type ErrorCopy = { eyebrow: string; heading: string; body: string };

	const notFound: ErrorCopy = {
		eyebrow: 'Error 404 · Not Found',
		heading: 'Looks like you are lost in cyberspace',
		body: "Whatever you were looking for, it is not here now. Let's try something else."
	};

	const defaultError = $derived<ErrorCopy>({
		eyebrow: `Error ${page.status} · Something went wrong`,
		heading: 'Houston, we have a problem.',
		body: page.error?.message || 'Something broke on the way here. Try again in a moment.'
	});

	const copy: ErrorCopy = $derived.by(() => {
		if (page.status === 404) {
			return notFound;
		}
		return defaultError;
	});
</script>

<SiteShell>
	<!-- The astronaut drifts about the stars behind this, bouncing off the words and buttons -->
	<div class="relative isolate flex flex-col gap-6 py-6">
		<DriftingAstronaut />

		<p class="text-[15px] font-semibold tracking-[0.16em] text-dream-mint uppercase">
			<SolidText text={copy.eyebrow} />
		</p>
		<h1
			class="max-w-[760px] text-[clamp(44px,5.2vw,72px)] leading-[1.02] font-medium tracking-[-0.03em]"
		>
			<SolidText text={copy.heading} />
		</h1>
		<p class="max-w-[520px] text-xl leading-normal text-dream-mint">
			<SolidText text={copy.body} />
		</p>

		<div class="mt-4 flex flex-wrap gap-4">
			<a
				href="/"
				data-solid
				class="inline-flex min-h-12 items-center bg-dream-cream px-6 text-[17px] font-semibold text-dream-navy no-underline hover:bg-dream-mint"
			>
				Take me home
			</a>
			<a
				href="/playlists"
				data-solid
				class="inline-flex min-h-12 items-center border-2 border-dream-teal px-6 text-[17px] font-semibold no-underline hover:border-dream-mint hover:text-dream-mint"
			>
				Browse playlists
			</a>
		</div>
	</div>
</SiteShell>
