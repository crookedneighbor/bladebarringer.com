/**
 * Where everything goes on the timeline. Only sums, from what's on it and how tall the cards
 * are, so it can all be tested without a page.
 */
import type { Game } from '#lib/games.js';
import {
	entrySpan,
	layoutSpans,
	monthIndex,
	positionOnSpine,
	stackRows,
	type PlacedItem,
	type SpineItem,
	type SpinePoint
} from '#lib/timeline-helpers.js';
import type { Contribution, Month, TimelineEntry } from '#lib/timeline.js';
import {
	BAR,
	BAR_GAP,
	BAR_STICK,
	CARD_GAP,
	CARD_MIDDLE,
	CARDS_TOP,
	GAME_TILE,
	GAMES_WIDE,
	HALF_GUTTER,
	HALF_LABEL,
	JOB_GAP,
	LANE,
	LIT_CLEAR,
	LIT_LANE,
	LONG,
	NOW_CLEAR,
	NOW_Y,
	PER_MONTH,
	PLAYLIST_ROW,
	ROW,
	ROW_STACKS,
	STACKED_ROW
} from './measurements.js';

export type Playlist = {
	year: string;
	title: string;
	description: string;
	image: string;
	permalink: string;
};

/** The jam games from one year, which share a card */
export type YearOfGames = {
	name: string;
	/** Newest first */
	games: Game[];
	/** When the first and last of them came out */
	start: Month;
	end: Month;
};

/**
 * Down the page in order: each card, each year's games, and each smaller contribution and each year's
 * playlist, newest first (in that order in the same month)
 */
export type Slot =
	| { type: 'card'; name: string; start: Month; entry: TimelineEntry }
	| { type: 'games'; name: string; start: Month; card: YearOfGames }
	| { type: 'contribution'; name: string; start: Month; contribution: Contribution }
	| { type: 'playlist'; name: string; start: Month; playlist: Playlist };

export function buildSlots({
	entries,
	games,
	contributions,
	playlists
}: {
	/** Newest first */
	entries: TimelineEntry[];
	games: Game[];
	contributions: Contribution[];
	playlists: Playlist[];
}): Slot[] {
	return [
		...entries.map((entry) => ({
			type: 'card' as const,
			name: entry.name,
			start: entrySpan(entry).start,
			entry
		})),
		...gamesByYear(games).map((card) => ({
			type: 'games' as const,
			name: card.name,
			start: card.start,
			card
		})),
		...contributions.map((contribution) => ({
			type: 'contribution' as const,
			name: contribution.name,
			start: contribution.start,
			contribution
		})),
		...playlists.map((playlist) => ({
			type: 'playlist' as const,
			name: `Playlist ${playlist.year}`,
			// Where its year starts, at the bottom of it, so it's level with its year on the spine
			start: `${Number(playlist.year)}-01` as const,
			playlist
		}))
	].sort((a, b) => monthIndex(b.start) - monthIndex(a.start));
}

/** The games that go on the timeline, wherever they are in the list, a card for each year */
export function gamesByYear(games: Game[]): YearOfGames[] {
	const shown = games
		.filter((game) => !game.hidden)
		.toSorted((a, b) => b.month.localeCompare(a.month));
	return [...new Set(shown.map(({ month }) => month.slice(0, 4)))].map((year) => {
		const games = shown.filter(({ month }) => month.startsWith(year));
		return {
			name: `${year} games`,
			games,
			start: games[games.length - 1].month,
			end: games[0].month
		};
	});
}

/** Every month from a year's first game to its last, with what came out in each, newest first */
export function gamesByMonth({ games, start, end }: YearOfGames) {
	return Array.from({ length: monthIndex(end) - monthIndex(start) + 1 }, (_, i) => {
		const number = String(Number(start.slice(5)) + i).padStart(2, '0');
		const month = `${start.slice(0, 4)}-${number}` as Month;
		return { month, games: games.filter((game) => game.month === month) };
	});
}

/** How many months go across a year's games on a narrow card: half of them, if they wouldn't fit */
export function narrowMonths(months: number): number {
	return months > 6 ? Math.ceil(months / 2) : months;
}

/** How tall a year of games will be once it's open, which goes by the month with the most in it in each row */
function guessGamesHeight(card: YearOfGames, width: number) {
	const months = gamesByMonth(card);
	const inside = width - 48;
	const wide = inside >= GAMES_WIDE;
	const across = wide ? months.length : narrowMonths(months.length);
	const tile = Math.min(GAME_TILE, inside / across);
	let height = wide ? 130 : 260;
	for (let i = 0; i < months.length; i += across) {
		const most = Math.max(...months.slice(i, i + across).map(({ games }) => games.length));
		height += most * tile + 32;
	}
	return height;
}

/** Whether it's a job, which is always open */
export function isJob(slot: Slot) {
	return slot.type === 'card' && slot.entry.kind === 'work';
}

/** How tall the row with something's name on is, given how wide the cards are */
export function rowHeight(slot: Slot, { width, bar }: { width: number; bar: boolean }) {
	// A project's bars stack up at the top of the window, so they're all the one height
	if (bar) return BAR;
	if (width < ROW_STACKS) return STACKED_ROW;
	return slot.type === 'playlist' ? PLAYLIST_ROW : ROW;
}

const linesOf = (text: string | undefined, width: number) =>
	Math.ceil((text?.length ?? 0) / ((width - 48) / 7.6));

/** How tall a job's card will be, from how many lines its text will wrap to, until it's measured */
export function guessJobHeight({ summary, roles, links }: TimelineEntry, width: number) {
	const roleLines = roles.length > 1 ? roles.length : 0;
	return 144 + linesOf(summary, width) * 24 + roleLines * 37 + (links ? 30 : 0);
}

/** How tall what opens under something's row will be, until it's measured */
export function guessBodyHeight(slot: Slot, width: number): number {
	if (slot.type === 'games') return guessGamesHeight(slot.card, width);
	if (slot.type === 'playlist') return 148;
	if (slot.type === 'contribution') return 56 + linesOf(slot.contribution.summary, width) * 24;
	return 90 + linesOf(slot.entry.summary, width) * 24;
}

/**
 * A long project or contribution: a slim bar that sticks to the top of the window from where the project ended,
 * stacked with any others going at the time, until it gets to where the project started.
 */
export type Bar = {
	name: string;
	/** Where it starts from */
	top: number;
	/** Where it's out of the way of another bar */
	bottom: number;
	/** Where it stops, level with when the project started */
	start: number;
	/** Which lane its line goes down, of the ones going at once */
	row: number;
	/** How many bars come before it down the page */
	order: number;
};

/**
 * How far below the top of the window each bar sticks, by name, once the window is `scrolled`
 * this far down the timeline. Each goes under the ones before it, and follows them up as they
 * leave, so a new one never has to cross one that's already there.
 */
export function stickAt(bars: Map<string, Bar>, scrolled: number): Map<string, number> {
	const sticks = new Map<string, number>();
	const above: number[] = [];
	for (const { name, start } of bars.values()) {
		const stick = Math.max(BAR_STICK, ...above.map((top) => top + BAR + BAR_GAP));
		sticks.set(name, stick);
		// It scrolls away with the page once it's back where it started
		above.push(Math.min(stick, start - scrolled));
	}
	return sticks;
}

/** How far from the spine a project's line goes down, in a lane of its own beside the cards */
export function laneAt({ row }: Bar) {
	return HALF_GUTTER - LANE * (row + 1);
}

export type TimelineLayout = {
	slots: Slot[];
	/** Where each slot goes */
	placed: PlacedItem[];
	/** Where each year starts */
	years: SpinePoint[];
	/** The long projects and contributions, by name */
	bars: Map<string, Bar>;
	/** Everything that's on the spine, for placing the dates between */
	markers: { month: number; y: number }[];
	height: number;
};

/**
 * Each job from its end down to its start, a long project's bar and card at either end, and
 * the years between them all
 */
export function layoutTimeline({
	slots,
	now,
	columns,
	slotHeight,
	rowHeight
}: {
	slots: Slot[];
	now: Month;
	/** Whether there's a column each side of the spine, rather than just the one */
	columns: boolean;
	/** How tall each is: a job's card, or a row with what's open under it */
	slotHeight: (slot: Slot) => number;
	/** How tall just its row is */
	rowHeight: (slot: Slot) => number;
}): TimelineLayout {
	const items = slots.map((slot): SpineItem => {
		const kind = spineKind(slot, { now, columns });
		// It meets the spine level with its name, open or not
		const middle = isJob(slot) ? CARD_MIDDLE : rowHeight(slot) / 2;
		return {
			kind,
			side: columns && isJob(slot) ? 0 : 1,
			start: slot.start,
			end: lastMonth(slot),
			height: slotHeight(slot),
			// A job's card has its top where it ended, and its bottom where it started
			middle: kind === 'track' ? 0 : middle
		};
	});

	const { placed, points, years } = layoutSpans(items, {
		now: { month: now, y: NOW_Y },
		start: CARDS_TOP,
		gaps: [JOB_GAP, CARD_GAP],
		perMonth: PER_MONTH,
		bar: BAR,
		clear: NOW_CLEAR
	});

	const spans = slots
		.flatMap((slot, i) => {
			const { top: start, end } = placed[i];
			if (items[i].kind !== 'bar' || end === undefined) return [];
			return [{ name: slot.name, top: end - BAR / 2, bottom: start - BAR_GAP, start }];
		})
		.sort((a, b) => a.top - b.top);
	const rows = stackRows(spans);

	return {
		slots,
		placed,
		years,
		bars: new Map(spans.map((span, i) => [span.name, { ...span, row: rows[i], order: i }])),
		markers: [{ month: now, y: NOW_Y }, ...years, ...points]
			.map(({ month, y }) => ({ month: monthIndex(month), y }))
			.sort((a, b) => a.y - b.y),
		height: Math.max(...placed.map(({ bottom }) => bottom), ...years.map(({ y }) => y + HALF_LABEL))
	};
}

/** How a slot goes down the spine. On a phone, everything's in one column where it started. */
export function spineKind(
	slot: Slot,
	{ now, columns }: { now: Month; columns: boolean }
): SpineItem['kind'] {
	// A playlist and a year's games are always from the one year
	if (!columns || slot.type === 'playlist' || slot.type === 'games') return 'point';
	if (isJob(slot)) return 'track';
	const end = lastMonth(slot) ?? now;
	return monthIndex(end) - monthIndex(slot.start) >= LONG ? 'bar' : 'point';
}

/** The time something covers, lit up beside the spine */
export type LitLine = {
	/** Which side of the spine it's on */
	left: boolean;
	/** Where it started, and where it ended, unless that was the same month */
	start: number;
	end?: number;
	/** How far from the spine it goes up and down */
	lane: number;
	/** Whether it's joined to its card where it started. A long project's bar has its own join. */
	toCard: boolean;
};

/**
 * What's lit, lined up with the time it covers. A job or a long project already has a line, so
 * that's where its goes. The rest get one between the years and the projects' lines. Only for a
 * column each side; on a phone there's no room beside the spine for it.
 */
export function litLine(layout: TimelineLayout, name: string | undefined): LitLine | undefined {
	const { slots, placed, bars, markers, years } = layout;
	const i = slots.findIndex((slot) => slot.name === name);
	const slot = slots[i];
	if (!slot) return undefined;

	const { start } = placed[i];
	const bar = bars.get(slot.name);
	if (isJob(slot) || bar) {
		const lane = bar ? laneAt(bar) : HALF_GUTTER;
		return { left: !bar, start, end: placed[i].end ?? NOW_Y, lane, toCard: false };
	}
	const last = lastMonth(slot);
	const end = last ? clearOfYears(positionOnSpine(markers, monthIndex(last)), years) : NOW_Y;
	return {
		left: false,
		start,
		end: last === slot.start ? undefined : Math.min(end, start),
		lane: LIT_LANE,
		toCard: true
	};
}

/** Moves an end that's just above or below a year's label out from behind it, like a December's */
function clearOfYears(y: number, years: SpinePoint[]): number {
	const year = years.find((year) => y !== year.y && Math.abs(y - year.y) < LIT_CLEAR);
	if (!year) return y;
	return y > year.y ? year.y + LIT_CLEAR : year.y - LIT_CLEAR;
}

/** The last month of something, if it's over */
function lastMonth(slot: Slot): Month | undefined {
	switch (slot.type) {
		case 'playlist':
			return `${Number(slot.playlist.year)}-12`;
		case 'games':
			return slot.card.end;
		case 'contribution':
			return slot.contribution.end ?? slot.start;
		case 'card':
			// A one-off happened at its start
			return slot.entry.milestone ? slot.start : entrySpan(slot.entry).end;
	}
}
