import { createContext } from 'svelte';
import { sortTimeline } from '#lib/timeline-helpers.js';
import type { Month, TimelineEntry } from '#lib/timeline.js';
import type { TimelineData } from '#lib/timeline-check.js';
import { editing, type List } from './editing.svelte.js';
import {
	buildSlots,
	guessBodyHeight,
	guessJobHeight,
	isJob,
	layoutTimeline,
	litLine,
	rowHeight,
	spineKind,
	stickAt,
	type Bar,
	type Slot
} from './layout.js';
import {
	BAR,
	BAR_GAP,
	BAR_STICK,
	COLUMNS_FROM,
	HALF_GUTTER,
	NARROW_CARDS_LEFT,
	NARROW_SPINE
} from './measurements.js';

type Input = { source: TimelineData; now: Month };

/**
 * The timeline as it is in the window: laid out to fit, and what's open. One for the page, which everything on it gets with `getView`.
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
		const { source } = this.#input();
		const { games } = source;
		return buildSlots({ entries: this.#entries, games });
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

	/** Each job's card's measured height, by name, once it's on the page */
	cards = $state<Record<string, number>>({});
	/** And of what opens under each of the rest. Nothing, where a browser only measures it open. */
	bodies = $state<Record<string, number>>({});

	isBar = (slot: Slot) =>
		spineKind(slot, { now: this.#input().now, columns: this.columns }) === 'bar';

	rowHeight = (slot: Slot) => rowHeight(slot, { width: this.#cardWidth, bar: this.isBar(slot) });

	/** How far open each of them is, from 0 to 1, while it's opening or closing */
	openness = $state<Record<string, number>>({});

	/** How much there is to see of what opens under something's row */
	#bodyHeight(slot: Slot) {
		const openness = this.openness[slot.name] ?? Number(this.isOpen(slot.name));
		const body = this.bodies[slot.name] || guessBodyHeight(slot, this.#cardWidth);
		return Math.round(body * openness);
	}

	#slotHeight = (slot: Slot) => {
		if (slot.type === 'card' && isJob(slot)) {
			return this.cards[slot.name] ?? guessJobHeight(slot.entry, this.#cardWidth);
		}
		// For a project that's open as a bar, this is the room for it where it started, so nothing
		// moves when it gets there
		return this.rowHeight(slot) + this.#bodyHeight(slot);
	};

	layout = $derived.by(() =>
		layoutTimeline({
			slots: this.slots,
			now: this.#input().now,
			columns: this.columns,
			slotHeight: this.#slotHeight,
			rowHeight: this.rowHeight
		})
	);

	/** The timeline itself, to measure how far down it the window is */
	element = $state<HTMLElement>();
	#scrolled = $state(0);
	#sticks = $derived(stickAt(this.layout.bars, this.#scrolled));

	scroll = () => {
		this.#scrolled = -(this.element?.getBoundingClientRect().top ?? 0);
	};

	/** How far below the top of the window a bar sticks */
	stickAt({ name, row }: Bar) {
		// Without JavaScript there's no telling how far down the window is, so they keep to their rows
		if (this.measuredWidth === undefined) return BAR_STICK + row * (BAR + BAR_GAP);
		return this.#sticks.get(name) ?? BAR_STICK;
	}
	/** What's been opened or closed, by name. The rest are closed. */
	#toggled = $state<Record<string, boolean>>({});
	/** The last thing opened, which has the time it covers lit up on the spine */
	#latest = $state<string>();

	/** While editing, the item open in the editor, or the card it's on for a game */
	picked = $derived.by(() => {
		const name = editing.on ? editing.item?.name : undefined;
		if (editing.selected?.list !== 'games') return name;
		return this.slots.find(
			(slot) => slot.type === 'games' && slot.card.games.some((game) => game.name === name)
		)?.name;
	});

	isOpen(name: string) {
		// What's being edited stays open, to see the edits in
		if (this.picked === name) return true;
		return this.#toggled[name] ?? false;
	}

	setOpen(name: string, open: boolean) {
		// A bar opens over what's below it, other bars too, so only one's open at a time
		if (open && this.layout.bars.has(name)) this.#closeBars(name);
		this.#toggled[name] = open;
		if (open) this.#latest = name;
		else if (this.#latest === name) this.#latest = undefined;
	}

	/** The year whose playlist is open, one at a time as they open over everything */
	openYear = $state<string>();
	/** Whether it's only open from coming back to the page, so it's just there, without sliding in */
	reopened = $state(false);

	setYear(year: string, open: boolean) {
		if (open) {
			if (this.openYear !== year) this.reopened = false;
			this.openYear = year;
		} else if (this.openYear === year) this.openYear = undefined;
	}

	/** Opens a year's playlist again, on coming back to the page */
	reopenYear(year?: string) {
		this.reopened = year !== undefined;
		this.openYear = year;
	}

	/** Closes any bar that's open over the rest of the timeline, unless it's back where it started */
	#closeBars(except?: string) {
		for (const [name, bar] of this.layout.bars) {
			const riding = this.#scrolled + this.stickAt(bar) < bar.start;
			if (name !== except && riding && this.#toggled[name]) this.setOpen(name, false);
		}
	}

	/** Pressing anywhere else closes an open bar or year */
	pressAway = (event: PointerEvent) => {
		const target = event.target as Element;
		this.#closeBars(target.closest<HTMLElement>('[data-project]')?.dataset.project);
		const year = target.closest<HTMLElement>('[data-year]')?.dataset.year;
		if (year !== this.openYear) this.openYear = undefined;
	};

	/** Escape does too, and keeps your place if it was in there */
	escape = (event: KeyboardEvent) => {
		if (event.key !== 'Escape') return;
		const within = document.activeElement?.closest<HTMLElement>('[data-project], [data-year]');
		within?.querySelector('summary')?.focus();
		this.#closeBars();
		this.openYear = undefined;
	};

	/** While editing, clicking something opens it in the editor, rather than its link */
	picking(list: List, name: string) {
		return (event: MouseEvent) => {
			if (!editing.on) return;
			event.preventDefault();
			event.stopPropagation();
			editing.select(list, name);
		};
	}

	/** What's lit on the spine: what's being edited, or else the last thing opened */
	lit = $derived(this.columns ? (this.picked ?? this.#latest) : undefined);
	litLine = $derived(litLine(this.layout, this.lit));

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

	/** How wide the gap is between the spine and what's right of it */
	hookWidth = $derived(`${this.columns ? HALF_GUTTER : NARROW_CARDS_LEFT - NARROW_SPINE}px`);

	/** Where the line between a card and the spine goes across, as wide as the gap between them */
	hookLeft(kind?: TimelineEntry['kind']) {
		if (!this.columns) return `${NARROW_SPINE}px`;
		return kind === 'work' ? `calc(50% - ${HALF_GUTTER}px)` : '50%';
	}
}

export const [getView, setView] = createContext<TimelineView>();
