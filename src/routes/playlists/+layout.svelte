<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { trackDirection } from '#lib/playlists/playlist.js';

	let { children } = $props();

	/**
	 * How the page changes from one song to the next:
	 * - slide: the song slides off the way you're going and the next slides in
	 * - records: the cover flips down like a sleeve in a crate, revealing the next
	 *   one behind it, while the title and artist swap with a short slide up
	 */
	const TRACK_TRANSITION: 'slide' | 'records' = 'records';

	onNavigate((navigation) => {
		if (
			!document.startViewTransition ||
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		)
			return;

		// From one song to another, the song moves the way you're going through the
		// playlist. Marked on the page (not as a view transition type) so it works in
		// every browser with view transitions.
		const direction = trackDirection(
			page.data.tracks ?? [],
			navigation.from?.params?.slug,
			navigation.to?.params?.slug
		);
		const root = document.documentElement;
		if (direction) {
			root.dataset.trackDirection = direction;
			root.dataset.trackTransition = TRACK_TRANSITION;
			// The new song's page opens at the top. From further down, everything would
			// fly up to its new place, so it all stays put and only changes in place.
			if (window.scrollY > 0) {
				root.dataset.trackJump = '';
			}
		}

		return new Promise((resolve) => {
			const transition = document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
			transition.finished.finally(() => {
				delete root.dataset.trackDirection;
				delete root.dataset.trackTransition;
				delete root.dataset.trackJump;
			});
		});
	});
</script>

{@render children()}

<style>
	/* Moving between songs, the cover keeps one name, so the old one and the new
	   one change as a pair. (Coming from the list, it keeps its own name, so the
	   little cover there grows into it.) */
	:global(:root[data-track-direction] .track-art) {
		view-transition-name: track-art !important;
	}

	/* The old song moves off and fades quickly, then the new one moves in, so the
	   two don't pile up: its details first, then the rest */
	:global(:root[data-track-direction]::view-transition-old(track-info)),
	:global(:root[data-track-direction]::view-transition-old(track-body)) {
		animation: 140ms ease-in both slide-out;
	}

	:global(:root[data-track-direction]::view-transition-new(track-info)),
	:global(:root[data-track-direction]::view-transition-new(track-body)) {
		animation: 260ms ease-out 120ms both slide-in;
	}

	:global(:root[data-track-direction]::view-transition-new(track-body)) {
		animation-delay: 160ms;
	}

	/* --- slide: everything slides sideways, the way you're going --- */

	:global(:root[data-track-transition='slide'][data-track-direction='forward']) {
		--slide-out: -48px 0;
		--slide-in: 48px 0;
	}

	:global(:root[data-track-transition='slide'][data-track-direction='back']) {
		--slide-out: 48px 0;
		--slide-in: -48px 0;
	}

	:global(:root[data-track-transition='slide']::view-transition-old(track-art)) {
		animation: 140ms ease-in both slide-out;
	}

	:global(:root[data-track-transition='slide']::view-transition-new(track-art)) {
		animation: 260ms ease-out 80ms both slide-in;
	}

	/* --- records: flipping through a crate --- */

	/* The title and the rest swap with a short slide: up going forward, down going back */
	:global(:root[data-track-transition='records'][data-track-direction='forward']) {
		--slide-out: 0 -20px;
		--slide-in: 0 20px;
	}

	:global(:root[data-track-transition='records'][data-track-direction='back']) {
		--slide-out: 0 20px;
		--slide-in: 0 -20px;
	}

	/* Going forward, the cover in front tips down towards you, revealing the next
	   one behind it, which comes up to the front */
	:global(
		:root[data-track-transition='records'][data-track-direction='forward']::view-transition-old(
				track-art
			)
	) {
		z-index: 1;
		transform-origin: bottom center;
		animation: 380ms ease-in both sleeve-tip;
	}

	:global(
		:root[data-track-transition='records'][data-track-direction='forward']::view-transition-new(
				track-art
			)
	) {
		animation: 360ms ease-out both sleeve-rise;
	}

	/* Going back, the same in reverse: the cover you passed tips back up in front,
	   and the one you were on sinks back behind it */
	:global(
		:root[data-track-transition='records'][data-track-direction='back']::view-transition-new(
				track-art
			)
	) {
		z-index: 1;
		transform-origin: bottom center;
		animation: 340ms ease-in reverse both sleeve-tip;
	}

	:global(
		:root[data-track-transition='records'][data-track-direction='back']::view-transition-old(
				track-art
			)
	) {
		animation: 340ms ease-out reverse both sleeve-rise;
	}

	/* --- either way --- */

	/* The highlight on the row of covers slides along to the new song */
	:global(:root[data-track-direction]::view-transition-group(*)) {
		animation-duration: 260ms;
	}

	/* ...unless the page is jumping back to the top, when nothing travels, and the
	   old song (mostly scrolled out of sight) isn't shown leaving up there */
	:global(:root[data-track-jump]::view-transition-group(*)) {
		animation: none;
	}

	:global(:root[data-track-jump]::view-transition-old(track-art)),
	:global(:root[data-track-jump]::view-transition-old(track-info)),
	:global(:root[data-track-jump]::view-transition-old(track-body)) {
		display: none;
	}

	@keyframes -global-slide-out {
		to {
			translate: var(--slide-out);
			opacity: 0;
		}
	}

	@keyframes -global-slide-in {
		from {
			translate: var(--slide-in);
			opacity: 0;
		}
	}

	/* A sleeve tipping forward off the front of the crate, hinged at its bottom
	   edge. Solid until it's nearly flat, so it reads as a sleeve, not a fade. */
	@keyframes -global-sleeve-tip {
		70% {
			opacity: 1;
		}
		to {
			transform: perspective(900px) rotateX(-80deg);
			opacity: 0;
		}
	}

	/* The sleeve behind: a little smaller and in shadow, coming up to the front */
	@keyframes -global-sleeve-rise {
		from {
			scale: 0.92;
			filter: brightness(0.7);
		}
	}
</style>
