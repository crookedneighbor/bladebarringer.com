/**
 * Dates and laying out the timeline. Kept apart from the data in `timeline.ts`, so a page
 * using only these (like the timeline editor) isn't reloaded when the data's saved.
 */
import type { Contribution, Month, Role, TimelineEntry } from './timeline.js';

/** `Mar 2025` for a one-off, or `2016–2023` for a span */
export function formatContribution({ start, end }: Contribution): string {
	if (!end) return formatMonth(start);
	return `${start.slice(0, 4)}–${end.slice(0, 4)}`;
}

const monthNames = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec'
];

/** `2015-03` as `Mar 2015` */
export function formatMonth(month: Month): string {
	const [year, monthNumber] = month.split('-');
	return `${monthNames[Number(monthNumber) - 1]} ${year}`;
}

/** `Mar 2015 – Apr 2018`, or `Jan 2024 – Present` */
export function formatSpan({ start, end }: Pick<Role, 'start' | 'end'>): string {
	return `${formatMonth(start)} – ${end ? formatMonth(end) : 'Present'}`;
}

/** The whole span of an entry, from its earliest role's start to its latest role's end */
export function entrySpan(entry: TimelineEntry): Pick<Role, 'start' | 'end'> {
	const starts = entry.roles.map((role) => role.start);
	const ends = entry.roles.map((role) => role.end);
	const earliest = (a: Month, b: Month) => (monthIndex(a) <= monthIndex(b) ? a : b);
	const latest = (a: Month, b: Month) => (monthIndex(a) >= monthIndex(b) ? a : b);
	return {
		start: starts.reduce(earliest),
		// Still going while any of it is
		end: ends.includes(undefined) ? undefined : (ends as Month[]).reduce(latest)
	};
}

/** `Mar 2015 – Apr 2018` for a span, or just `Aug 2016` for a milestone */
export function formatEntrySpan(entry: TimelineEntry): string {
	const span = entrySpan(entry);
	return entry.milestone ? formatMonth(span.start) : formatSpan(span);
}

/** Newest start first, so the timeline reads from now back */
export function sortTimeline(entries: TimelineEntry[]): TimelineEntry[] {
	return [...entries].sort((a, b) => entrySpan(b).start.localeCompare(entrySpan(a).start));
}

/** Months since the start of year 0, so months can be subtracted */
export function monthIndex(month: Month): number {
	const [year, monthNumber] = month.split('-');
	return Number(year) * 12 + Number(monthNumber) - 1;
}

/** The month a date falls in */
export function toMonth(date: Date): Month {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` as Month;
}

/**
 * How far down the spine a month is, between the points marked on it (newest first): as far
 * between the two either side of it as its date is
 */
export function positionOnSpine(markers: { month: number; y: number }[], month: number): number {
	if (month >= markers[0].month) return markers[0].y;

	for (let i = 0; i < markers.length - 1; i++) {
		const newer = markers[i];
		const older = markers[i + 1];
		if (month < older.month) continue;
		if (newer.month === older.month) return older.y;
		const fraction = (newer.month - month) / (newer.month - older.month);
		return newer.y + fraction * (older.y - newer.y);
	}

	return markers[markers.length - 1].y;
}

/** Each January before one month, back to the one that starts another's year, newest first */
export function januaries(before: Month, back: Month): Month[] {
	const months: Month[] = [];
	for (let year = Number(before.slice(0, 4)); year >= Number(back.slice(0, 4)); year--) {
		const january = `${year}-01` as Month;
		if (january < before) months.push(january);
	}
	return months;
}

/** Something to lay out down the spine by `layoutSpans` */
export type SpineItem = {
	/**
	 * `track`: its card goes at its end, and rides down to its start. `bar`: a slim bar goes at
	 * its end, and its card at its start. `point`: just goes at its start.
	 */
	kind: 'track' | 'bar' | 'point';
	side: 0 | 1;
	start: Month;
	/** Left out while it's still going */
	end?: Month;
	height: number;
	/** How far down from its top it meets the spine */
	middle: number;
};

/** Where a month is down the spine */
export type SpinePoint = { month: Month; y: number };

export type PlacedItem = {
	/** The top of its card, or of a track's card before it's ridden down */
	top: number;
	/** The bottom of its card, or of the track it rides down */
	bottom: number;
	/** Where it starts on the spine */
	start: number;
	/** Where it ends on the spine, when it has a track or a bar */
	end?: number;
};

/**
 * Lays items out down both sides of the spine, newest first, each at the dates it covers, with
 * the start of every year marked between them. Goes back through time a month at a time, each
 * at least `perMonth` long, and longer where what's on either side needs the room. What
 * happened in the same month meets the spine at the same place, unless it's on the same side.
 */
export function layoutSpans(
	items: SpineItem[],
	{
		now,
		fixed,
		start,
		gaps,
		perMonth,
		bar,
		clear
	}: {
		now: { month: Month; y: number };
		/** What's already on the spine, newest first, which everything but a track goes below */
		fixed: { month: Month; y: number }[];
		/** Where the right side starts, below what's fixed */
		start: number;
		/** Between one thing and the next on each side */
		gaps: [number, number];
		perMonth: number;
		/** A bar's height */
		bar: number;
		/** How far below Now a year has to be, to be clear of its marker */
		clear: number;
	}
): { placed: PlacedItem[]; points: SpinePoint[]; years: SpinePoint[] } {
	const placed: PlacedItem[] = items.map(() => ({ top: 0, bottom: 0, start: 0 }));
	const points: SpinePoint[] = [];
	const years: SpinePoint[] = [];
	const bottoms = [-Infinity, start - gaps[1]];
	let last = fixed.at(-1) ?? now;

	// What's still going ends at Now, one bar below another
	let bars = 0;
	items.forEach(({ kind, end, middle }, i) => {
		if (kind === 'point' || end) return;
		const y = kind === 'bar' ? now.y + bars++ * (bar + gaps[1] / 2) : now.y;
		placed[i].end = y;
		if (kind === 'track') placed[i].top = y - middle;
	});

	/** The highest an item's start or end can meet the spine, below what's on its side */
	function highest({ i, ending }: { i: number; ending: boolean }) {
		const { kind, side, height, middle } = items[i];
		if (kind === 'track' && !ending) return placed[i].top + height;
		return bottoms[side] + gaps[side] + (kind === 'bar' && ending ? bar / 2 : middle);
	}

	/** Puts an item's start or end at `y`, or as soon below it as there's room */
	function place(event: { i: number; ending: boolean }, y: number) {
		const { i, ending } = event;
		const { kind, side, height, middle } = items[i];
		const at = Math.max(y, highest(event));
		if (ending) {
			placed[i].end = at;
			if (kind === 'track') placed[i].top = at - middle;
			else bottoms[side] = at + bar / 2;
			return at;
		}
		placed[i].start = at;
		if (kind !== 'track') placed[i].top = at - middle;
		bottoms[side] = placed[i].bottom = kind === 'track' ? at : placed[i].top + height;
		return at;
	}

	// In the same month, what started goes above what ended, as when one job follows another
	const events = items
		.flatMap(({ kind, start, end }, i) => [
			{ i, month: start, ending: false },
			...(kind !== 'point' && end ? [{ i, month: end, ending: true }] : [])
		])
		.sort(
			(a, b) =>
				b.month.localeCompare(a.month) ||
				// Unless it's the same one, which ends above where it started
				(a.i === b.i ? Number(b.ending) - Number(a.ending) : Number(a.ending) - Number(b.ending))
		);

	const oldest = events.at(-1)?.month ?? last.month;
	const newYears = januaries(now.month, oldest);

	// A job or a year that's among what's already there goes at its date between them
	const among = [now, ...fixed].map(({ month, y }) => ({ month: monthIndex(month), y }));
	const fixedTo = last.month;
	const isAmong = ({ i, month }: { i: number; month: Month }) =>
		items[i].kind === 'track' && month > fixedTo;
	for (const event of events.filter(isAmong)) {
		place(event, positionOnSpine(among, monthIndex(event.month)));
	}
	for (const month of newYears.filter((month) => month > fixedTo)) {
		const y = Math.max(positionOnSpine(among, monthIndex(month)), now.y + clear);
		years.push({ month, y });
	}

	// The rest goes below, and is no newer than that, so the spine stays in order
	const rest = events
		.filter((event) => !isAmong(event))
		.map((event) => ({ ...event, month: event.month < fixedTo ? event.month : fixedTo }));
	const months = new Set([...rest.map(({ month }) => month), ...newYears]);
	const order = [...months].filter((month) => month <= fixedTo).sort((a, b) => b.localeCompare(a));
	for (const month of order) {
		const during = rest.filter((event) => event.month === month);
		const y = Math.max(
			last.y + (monthIndex(last.month) - monthIndex(month)) * perMonth,
			...during.map(highest)
		);
		if (newYears.includes(month)) years.push({ month, y });
		points.push({ month, y });
		last = { month, y: Math.max(y, ...during.map((event) => place(event, y))) };
		if (last.y > y) points.push(last);
	}

	return { placed, points, years };
}

/**
 * Which row each span sticks in, so ones going at the same time stack up. Takes where each
 * starts and stops down the page, in order of where they start.
 */
export function stackRows(spans: { top: number; bottom: number }[]): number[] {
	const ends: number[] = [];
	return spans.map(({ top, bottom }) => {
		const free = ends.findIndex((end) => end <= top);
		const row = free === -1 ? ends.length : free;
		ends[row] = bottom;
		return row;
	});
}

/**
 * Whether a bar has landed where it started, as its card: once the whole card would be in view
 * there, or in a window too short for that, once the card's top is up to where the bar sticks
 */
export function hasLanded(
	{ start, height, stick }: { start: number; height: number; stick: number },
	/** How far down the timeline the top of the window is, how tall it is, and the space to leave */
	{ scrolled, view, margin }: { scrolled: number; view: number; margin: number }
): boolean {
	return scrolled >= Math.min(start - stick, start + height + margin - view);
}
