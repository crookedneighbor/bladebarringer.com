import type { onNavigate } from '$app/navigation';

type OnNavigate = Parameters<Parameters<typeof onNavigate>[0]>[0];

const CARD = '::view-transition-group(playlist-card)';

/** Whether the browser can show a page change as a view transition, and it's wanted */
export function canTransition() {
	return (
		Boolean(document.startViewTransition) &&
		!window.matchMedia('(prefers-reduced-motion: reduce)').matches
	);
}

/**
 * Whether a playlist's card on the timeline is opening out into its page, or the page is closing
 * back into the card
 */
export function cardDirection({ from, to }: Pick<OnNavigate, 'from' | 'to'>) {
	const route = `${from?.route.id} ${to?.route.id}`;
	if (route === '/timeline /playlists/[id]') return 'open';
	if (route === '/playlists/[id] /timeline') return 'close';
	return undefined;
}

/**
 * Changes the page with a view transition, for returning from `onNavigate`. Between the timeline
 * and a playlist, the card and the page change into each other; the styles for it are in app.css.
 */
export function transitionPage(
	navigation: OnNavigate,
	finished?: () => void
): Promise<void> | undefined {
	if (!canTransition()) return;

	const root = document.documentElement;
	const direction = cardDirection(navigation);
	if (direction) {
		root.dataset.playlistCard = direction;
		// How far the page is scrolled past the top of the window, which is where the card meets it
		root.style.setProperty('--page-shift', `${direction === 'close' ? -window.scrollY : 0}px`);
	}

	return new Promise((resolve) => {
		const transition = document.startViewTransition(async () => {
			resolve();
			await navigation.complete;
		});
		if (direction) {
			// It's skipped if the window's hidden, or another starts
			transition.ready.then(() => fitToWindow(direction)).catch(() => {});
		}
		transition.finished.finally(() => {
			if (direction) {
				delete root.dataset.playlistCard;
				root.style.removeProperty('--page-shift');
			}
			finished?.();
		});
	});
}

/** The page's much taller than the window, so the card grows to fill just the window instead */
function fitToWindow(direction: 'open' | 'close') {
	for (const animation of document.getAnimations()) {
		const { effect } = animation;
		if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== CARD) continue;
		const page = {
			transform: 'none',
			width: `${document.documentElement.clientWidth}px`,
			height: `${window.innerHeight}px`
		};
		const [{ transform, width, height, easing }] = effect.getKeyframes();
		const card = { transform, width, height };
		// Left out, an end is wherever the thing is on the new page
		const [first, last] = direction === 'open' ? [card, page] : [page, {}];
		// Eased the same as what's in the card, to keep up with it
		effect.setKeyframes([{ ...first, easing }, last] as Keyframe[]);
	}
}
