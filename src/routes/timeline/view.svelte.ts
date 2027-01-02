import { createContext } from 'svelte';
import { entrySpan, hasLanded, sortTimeline } from '#lib/timeline-helpers.js';
import type { Month, TimelineEntry } from '#lib/timeline.js';
import type { TimelineData } from '#lib/timeline-check.js';
import { editing, type List } from './editing.svelte.js';
import {
	buildSlots,
	guessHeight,
	layoutTimeline,
	litLine,
	stickAt,
	type Bar,
	type Playlist,
	type YearOfGames
} from './layout.js';
import {
	COLUMNS_FROM,
	HALF_GUTTER,
	NARROW_CARDS_LEFT,
	NARROW_SPINE,
	NEAR
} from './measurements.js';
import type { Emphasis } from './styles.js';

type Input = { source: TimelineData; playlists: Playlist[]; now: Month };

/**
 * The timeline as it is in the window: laid out to fit, how far down it's scrolled, and what's
 * being pointed at. One for the page, which everything on it gets with `getView`.
 */
export class TimelineView {
	#input: () => Input;

	/** Takes a function, so it keeps up with what's being edited */
	constructor(input: () => Input) {
		this.#input = input;
	}

	/** Newest first, the order they're read in down the page */
	#entries = $derived.by(() => sortTimeline(this.#input().source.timeline));

	slots = $derived.by(() => {
		const { source, playlists } = this.#input();
		const { contributions, games } = source;
		return buildSlots({ entries: this.#entries, games, contributions, playlists });
	});

	/**
	 * Measured once the page is up. Until then it's laid out as wide as the page gets, and the
	 * page's styles make that one column on a phone.
	 */
	measuredWidth = $state<number>();
	#width = $derived(this.measuredWidth ?? 1100);
	columns = $derived(this.#width >= COLUMNS_FROM);
	#cardWidth = $derived(
		this.columns ? (this.#width - HALF_GUTTER * 2) / 2 : this.#width - NARROW_CARDS_LEFT
	);

	/** Each card's measured height, by name, once it's on the page */
	heights = $state<Record<string, number>>({});

	cardHeight = (card: TimelineEntry | YearOfGames) =>
		this.heights[card.name] ?? guessHeight(card, this.#cardWidth);

	layout = $derived.by(() =>
		layoutTimeline({
			slots: this.slots,
			now: this.#input().now,
			columns: this.columns,
			cardHeight: this.cardHeight
		})
	);

	/** The timeline itself, to measure how far down it the window is */
	element = $state<HTMLElement>();
	/** How far down the timeline the top of the window is, and the furthest it can get */
	scrolled = $state(-Infinity);
	#lastScroll = $state(Infinity);

	measureScroll = () => {
		if (!this.element) return;
		this.scrolled = -this.element.getBoundingClientRect().top;
		const { scrollHeight, clientHeight } = document.documentElement;
		this.#lastScroll = this.scrolled + scrollHeight - clientHeight - window.scrollY;
	};

	/** Whether a project's bar has got to where the project started, and is its card */
	isLanded(bar: Bar) {
		const at = { start: bar.start, stick: stickAt(bar) };
		return hasLanded(at, { scrolled: this.scrolled, last: this.#lastScroll, near: NEAR });
	}

	/**
	 * The name of the card being pointed at or tabbed into. By name, as `$state` would wrap an
	 * entry in a proxy that's never `===` it.
	 */
	#hovered = $state<string>();
	/** While editing, the item open in the editor, or the card it's on for a game */
	#picked = $derived.by(() => {
		const name = editing.on ? editing.item?.name : undefined;
		if (editing.selected?.list !== 'games') return name;
		return this.slots.find(
			(slot) => slot.type === 'games' && slot.card.games.some((game) => game.name === name)
		)?.name;
	});
	/**
	 * What stands out while everything else dims: what's pointed at, or else what's being
	 * edited, so its popover stays open to see the edits in
	 */
	focused = $derived(this.#hovered ?? this.#picked);

	#blur(name: string) {
		if (this.#hovered === name) this.#hovered = undefined;
	}

	/** While editing, clicking something opens it in the editor, rather than its link */
	picking(list: List, name: string) {
		return (event: MouseEvent) => {
			if (!editing.on) return;
			event.preventDefault();
			event.stopPropagation();
			editing.select(list, name);
		};
	}

	/**
	 * For an element to spread, so it stands out while it's pointed at or tabbed into. With the
	 * `list` it's in, it can be clicked to edit it too.
	 */
	pointing(name: string, { list, tappable = false }: { list?: List; tappable?: boolean } = {}) {
		const focus = () => (this.#hovered = name);
		return {
			onpointerenter: focus,
			onpointerleave: (event: PointerEvent) => {
				// A finger leaves as soon as it's lifted, so what's been tapped open stays open until
				// a tap elsewhere
				if (!tappable || event.pointerType !== 'touch') this.#blur(name);
			},
			onfocusin: focus,
			onfocusout: (event: FocusEvent) => {
				// Unless it's for another link that's in it too
				const element = event.currentTarget as HTMLElement;
				if (!element.contains(event.relatedTarget as Node | null)) this.#blur(name);
			},
			onclickcapture: list && this.picking(list, name)
		};
	}

	tapAway = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') return;
		if (!(event.target as Element).closest('article')) this.#hovered = undefined;
	};

	/** How a card stands out, or what goes with it */
	emphasis(name: string): Emphasis {
		if (!this.focused) return 'rest';
		return this.focused === name ? 'lit' : 'dim';
	}

	/** The names of the contributions and playlists, which are lines rather than cards */
	#lineNames = $derived(
		this.slots
			.filter(({ type }) => type === 'contribution' || type === 'playlist')
			.map(({ name }) => name)
	);

	/** A line stands out while it's pointed at, and dims while a card is */
	lineEmphasis(name: string): Emphasis {
		if (!this.focused) return 'rest';
		if (!this.#lineNames.includes(this.focused)) return 'dim';
		return this.focused === name ? 'lit' : 'rest';
	}

	/** Now stands out with a card that's still going, and dims with one that isn't */
	nowEmphasis = $derived.by((): Emphasis => {
		const entry = this.#entries.find((each) => each.name === this.focused);
		if (!entry) return 'rest';
		if (entry.milestone || entrySpan(entry).end) return 'dim';
		return 'lit';
	});

	litLine = $derived(this.columns ? litLine(this.layout, this.focused) : undefined);

	/** Where something goes across: a job left of the spine and the rest right, or the one column */
	across(kind?: TimelineEntry['kind']) {
		if (!this.columns) return { left: `${NARROW_CARDS_LEFT}px`, right: '0' };
		if (kind === 'work') return { left: '0', right: `calc(50% + ${HALF_GUTTER}px)` };
		return { left: `calc(50% + ${HALF_GUTTER}px)`, right: '0' };
	}

	/** Where something centred on the spine goes across, given its width */
	onSpine(itemWidth: number) {
		return this.columns ? `calc(50% - ${itemWidth / 2}px)` : `${NARROW_SPINE - itemWidth / 2}px`;
	}

	/** Where the line between a card and the spine goes across, as wide as the gap between them */
	hookLeft(kind?: TimelineEntry['kind']) {
		if (!this.columns) return `${NARROW_SPINE}px`;
		return kind === 'work' ? `calc(50% - ${HALF_GUTTER}px)` : '50%';
	}
}

export const [getView, setView] = createContext<TimelineView>();
