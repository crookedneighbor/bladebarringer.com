/**
 * Where everything goes on the timeline. Only sums, from what's on it and how tall the cards
 * are, so it can all be tested without a page.
 */
import type { Game } from '#lib/games.js';
import {
	entrySpan,
	formatMonth,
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
	CONTRIBUTION_ROW,
	COVER,
	GAME_TILE,
	GAMES_WIDE,
	HALF_GUTTER,
	HALF_LABEL,
	JOB_GAP,
	LANE,
	LINE_INSET,
	LONG,
	NOW_CLEAR,
	NOW_Y,
	PER_MONTH,
	PLAYLIST_ROW
} from './measurements.js';

export type Playlist = { year: string; title: string; image: string; permalink: string };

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
 * Down the page in order: each card, each year's games, and each smaller contribution and year's playlist as a
 * line of its own on the After hours side, newest first (in that order in the same month)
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

/** How tall a year of games will be, which goes by the month with the most in it in each row */
function guessGamesHeight(card: YearOfGames, width: number) {
	const months = gamesByMonth(card);
	const inside = width - 52;
	const wide = inside >= GAMES_WIDE;
	const across = wide ? months.length : narrowMonths(months.length);
	const tile = Math.min(GAME_TILE, inside / across);
	let height = wide ? 220 : 320;
	for (let i = 0; i < months.length; i += across) {
		const most = Math.max(...months.slice(i, i + across).map(({ games }) => games.length));
		height += most * tile + 32;
	}
	return height;
}

/** How tall a card will be, from how many lines its text will wrap to, until it's measured */
export function guessHeight(card: TimelineEntry | YearOfGames, width: number) {
	if ('games' in card) return guessGamesHeight(card, width);
	const lettersPerLine = (width - 52) / 7.6;
	const summaryLines = Math.ceil((card.summary?.length ?? 0) / lettersPerLine);
	const roleLines = card.roles.length > 1 ? card.roles.length : 0;
	const linkLines = card.links ? 1 : 0;
	return 144 + summaryLines * 24 + roleLines * 37 + linkLines * 30;
}

type CardHeight = (card: TimelineEntry | YearOfGames) => number;

function slotHeight(slot: Slot, cardHeight: CardHeight) {
	if (slot.type === 'card') return cardHeight(slot.entry);
	if (slot.type === 'games') return cardHeight(slot.card);
	return slot.type === 'playlist' ? PLAYLIST_ROW : CONTRIBUTION_ROW;
}

/**
 * A long project: a slim bar that sticks to the top of the window from where the project ended,
 * stacked with any others going at the time. Once it's near where the project started, it
 * drops down to there and opens into its card.
 */
export type Bar = {
	name: string;
	/** Where it starts from */
	top: number;
	/** Where it's out of the way of another bar */
	bottom: number;
	/** The top of its card, where it lands */
	start: number;
	/** Which it is of the ones stuck at once, from the top */
	row: number;
};

/** How far below the top of the window a bar sticks */
export function stickAt({ row }: Bar) {
	return BAR_STICK + row * (BAR + BAR_GAP);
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
	/** The long projects, by name */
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
	cardHeight
}: {
	slots: Slot[];
	now: Month;
	/** Whether there's a column each side of the spine, rather than just the one */
	columns: boolean;
	cardHeight: CardHeight;
}): TimelineLayout {
	const items = slots.map((slot): SpineItem => {
		const kind = spineKind(slot, { now, columns });
		const height = slotHeight(slot, cardHeight);
		const isCard = slot.type === 'card' || slot.type === 'games';
		const middle = isCard ? CARD_MIDDLE : height / 2;
		return {
			kind,
			side: columns && slot.type === 'card' && slot.entry.kind === 'work' ? 0 : 1,
			start: slot.start,
			end: slot.type === 'card' ? entrySpan(slot.entry).end : undefined,
			height,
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
		bars: new Map(spans.map((span, i) => [span.name, { ...span, row: rows[i] }])),
		markers: [{ month: now, y: NOW_Y }, ...years, ...points]
			.map(({ month, y }) => ({ month: monthIndex(month), y }))
			.sort((a, b) => a.y - b.y),
		height: Math.max(...placed.map(({ bottom }) => bottom), ...years.map(({ y }) => y + HALF_LABEL))
	};
}

/** How a slot goes down the spine. On a phone, everything's in one column where it started. */
function spineKind(
	slot: Slot,
	{ now, columns }: { now: Month; columns: boolean }
): SpineItem['kind'] {
	if (!columns || slot.type !== 'card' || slot.entry.milestone) return 'point';
	if (slot.entry.kind === 'work') return 'track';
	const { start, end = now } = entrySpan(slot.entry);
	return monthIndex(end) - monthIndex(start) >= LONG ? 'bar' : 'point';
}

/** One end of a lit line: where it meets the spine, and where it runs up or down to beside it */
export type LineEnd = {
	y: number;
	to: number;
	/** How far from the spine it runs along to */
	reach: number;
	label?: string;
};

/** A line from a card starts this far inside it, so it comes out from behind its top edge */
const INSIDE = 10;

export type LitLine = { left: boolean; ends: LineEnd[] };

/**
 * What's lit, lined up with the time it covers. A job or a long project has its own line, so
 * only needs its start and end marked. A shorter project's goes from behind its card's top up
 * its column to where it ended, then into the spine. A playlist's goes from its cover to the
 * beginning and the end of its year. A year's games go
 * like a shorter project, from the first of them to the last. In front of the cards it passes, so it can be followed
 * all the way. Only for a column each side; on a phone the cards are one column, with no room
 * beside them for it.
 */
export function litLine(layout: TimelineLayout, name: string | undefined): LitLine | undefined {
	const { slots, placed, bars, markers } = layout;
	const i = slots.findIndex((slot) => slot.type !== 'contribution' && slot.name === name);
	const slot = slots[i];
	if (!slot) return undefined;
	if (slot.type === 'playlist') {
		return { left: false, ends: yearEnds(slot.playlist, placed[i].top, layout) };
	}
	if (slot.type === 'games') {
		const { start, end } = slot.card;
		const { start: from, top } = placed[i];
		const first = { y: from, to: from, reach: HALF_GUTTER, label: formatMonth(start) };
		if (start === end) return { left: false, ends: [first] };
		const y = positionOnSpine(markers, monthIndex(end));
		const last = { y, to: top + INSIDE, reach: HALF_GUTTER + LINE_INSET, label: formatMonth(end) };
		return { left: false, ends: [first, last] };
	}
	if (slot.type !== 'card') return undefined;

	const { entry } = slot;
	const left = entry.kind === 'work';
	const { start, end } = entrySpan(entry);
	const from = placed[i].start;
	const started = { y: from, to: from, reach: HALF_GUTTER };
	// A one-off happened at its start, so has nowhere to run to
	if (entry.milestone) return { left, ends: [{ ...started, label: formatMonth(start) }] };

	const y = placed[i].end ?? (end ? positionOnSpine(markers, monthIndex(end)) : NOW_Y);
	const ended = { y, label: end && `Ended ${formatMonth(end)}` };
	const bar = bars.get(entry.name);
	// One with a line of its own only needs its ends marked
	if (left || bar) {
		const reach = bar ? laneAt(bar) : HALF_GUTTER;
		const ends = [
			{ ...started, reach, label: `Started ${formatMonth(start)}` },
			{ ...ended, to: y, reach }
		];
		return { left, ends };
	}
	const to = placed[i].top + INSIDE;
	return {
		left,
		ends: [
			{ ...started, label: `Started ${formatMonth(start)}` },
			{ ...ended, to, reach: HALF_GUTTER + LINE_INSET }
		]
	};
}

/**
 * The end and the beginning of a playlist's year. It's at the beginning itself, so that goes
 * straight across from its cover, and the end goes up from the top of it.
 */
function yearEnds(
	{ year }: Playlist,
	rowTop: number,
	{ slots, placed, markers }: TimelineLayout
): LineEnd[] {
	const end = positionOnSpine(markers, monthIndex(`${Number(year)}-12`));
	// Clear of the next year's playlist, when that's right above
	const above = slots.findLastIndex(
		(slot, i) => slot.type === 'playlist' && placed[i].top < rowTop
	);
	const y = above === -1 ? end : Math.max(end, placed[above].top + PLAYLIST_ROW);
	const middle = rowTop + PLAYLIST_ROW / 2;
	return [
		{
			y,
			to: rowTop + (PLAYLIST_ROW - COVER) / 2,
			reach: HALF_GUTTER + COVER / 2,
			// A year that's still going runs up to Now, which labels it
			label: y === NOW_Y ? undefined : `Dec ${year}`
		},
		{ y: middle, to: middle, reach: HALF_GUTTER, label: `Jan ${year}` }
	];
}
