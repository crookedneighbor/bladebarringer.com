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
 * Where cards go down two sides of a spine, newest first. Each side stacks on its own, so
 * one side's cards tuck in beside the other's instead of waiting below them, but each card
 * still starts at least `step` below the one before it, so they read in order down the page.
 * Takes the cards in order, with the side each goes on and its height, and gives back the
 * top of each. A card's `room` is extra space above it, after the one before it (or the
 * start), as for year labels on the spine between the two.
 */
export function interlock(
	cards: { side: number; height: number; room?: number }[],
	{ start, gap, step }: { start: number; gap: number; step: number }
): number[] {
	const bottoms: number[] = [];
	let previousTop = -Infinity;

	return cards.map(({ side, height, room = 0 }, i) => {
		const top = Math.max(
			start + (i === 0 ? room : 0),
			(bottoms[side] ?? -Infinity) + gap,
			previousTop + step + room
		);
		bottoms[side] = top + height;
		previousTop = top;
		return top;
	});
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

/**
 * The years whose start falls strictly between two months (the newer first), newest first,
 * leaving out any in `skip`
 */
export function yearsBetween(newer: Month, older: Month, skip: Set<string> = new Set()): string[] {
	const years: string[] = [];
	for (let year = Number(newer.slice(0, 4)); year >= Number(older.slice(0, 4)); year--) {
		const january = monthIndex(`${year}-01`);
		const between = january < monthIndex(newer) && january > monthIndex(older);
		if (between && !skip.has(String(year))) years.push(String(year));
	}
	return years;
}

/**
 * A label for each year that isn't one of the points on the spine (newest first), spread
 * evenly between the points either side of it
 */
export function spreadYears(
	points: { month: Month; y: number }[],
	skip: Set<string> = new Set()
): { year: string; month: Month; y: number }[] {
	return points.slice(1).flatMap((older, i) => {
		const newer = points[i];
		const years = yearsBetween(newer.month, older.month, skip);
		return years.map((year, k) => ({
			year,
			month: `${year}-01` as Month,
			y: newer.y + ((k + 1) * (older.y - newer.y)) / (years.length + 1)
		}));
	});
}
