/** A month as `YYYY-MM` */
export type Month = `${number}-${number}`;

export type Role = {
	title: string;
	start: Month;
	/** Left out while it's still going */
	end?: Month;
};

export type TimelineEntry = {
	kind: 'work' | 'open-source';
	/** The company, or the project */
	name: string;
	href?: string;
	location?: string;
	/** Newest first. A project's role is what I did there. */
	roles: Role[];
	/** A one-off, like a package's first release: a moment, not a span, so it has no end */
	milestone?: boolean;
	summary?: string;
};

/**
 * Jobs (from LinkedIn) and the open source I've done outside of work (from GitHub).
 * Open source done for a job (all the Braintree repos) belongs to the job.
 */
export const timeline: TimelineEntry[] = [
	{
		kind: 'work',
		name: 'Splice',
		href: 'https://splice.com',
		location: 'Remote',
		roles: [{ title: 'Senior Frontend Developer', start: '2024-01' }]
	},
	{
		kind: 'work',
		name: 'Bandcamp',
		href: 'https://bandcamp.com',
		location: 'Remote',
		roles: [{ title: 'Senior Software Engineer', start: '2023-03', end: '2023-10' }]
	},
	{
		kind: 'open-source',
		name: 'Commander Spellbook',
		href: 'https://github.com/SpaceCowMedia/commander-spellbook-site',
		roles: [{ title: 'Contributor', start: '2020-10', end: '2023-03' }],
		summary:
			'Helped build the modern version of the site for finding Magic: The Gathering Commander combos, with 60+ merged pull requests.'
	},
	{
		kind: 'open-source',
		name: 'Scryfall Tagger',
		href: 'https://tagger.scryfall.com',
		roles: [{ title: 'Contributor', start: '2019-10' }],
		summary:
			'Help Magic players tag artwork and cards on Scryfall: 200+ merged pull requests to Tagger, plus work on the main site and its art-guessing game.'
	},
	{
		kind: 'work',
		name: 'Braintree',
		href: 'https://www.braintreepayments.com',
		location: 'Chicago',
		roles: [
			{ title: 'Software Engineering Manager', start: '2022-05', end: '2023-03' },
			{ title: 'Software Engineer, Member of Technical Staff 1', start: '2021-07', end: '2022-05' },
			{ title: 'Senior Software Engineer', start: '2018-04', end: '2021-07' },
			{ title: 'Software Engineer', start: '2015-03', end: '2018-04' }
		],
		summary:
			'Built Braintree’s open source web payment libraries, including Drop-in UI, card-validator and credit-card-type.'
	},
	{
		kind: 'open-source',
		name: 'Habitica',
		href: 'https://github.com/HabitRPG/habitica',
		roles: [{ title: 'Repo admin', start: '2014-07', end: '2017-11' }],
		summary:
			'Made nearly 3,000 commits to the open source habit tracker that plays like an RPG, and became a repo admin in 2014.'
	},
	{
		kind: 'work',
		name: 'Crossway',
		href: 'https://www.crossway.org',
		location: 'Wheaton, IL',
		roles: [{ title: 'IT Support', start: '2012-09', end: '2015-03' }],
		summary:
			'Set up and supported employees’ Macs, PCs, printers, tablets and phones, and troubleshot software and hardware.'
	}
];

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

/** The whole span of an entry, from its first role to its last */
export function entrySpan(entry: TimelineEntry): Pick<Role, 'start' | 'end'> {
	const newest = entry.roles[0];
	const oldest = entry.roles[entry.roles.length - 1];
	return { start: oldest.start, end: newest.end };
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
 * top of each.
 */
export function interlock(
	cards: { side: number; height: number }[],
	{ start, gap, step }: { start: number; gap: number; step: number }
): number[] {
	const bottoms: number[] = [];
	let previousTop = -Infinity;

	return cards.map(({ side, height }) => {
		const top = Math.max(start, (bottoms[side] ?? -Infinity) + gap, previousTop + step);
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
 * Side-by-side lanes for lines running up beside each other, so none overlap. The lines
 * reaching least far up go nearest the spine, so the ones reaching further run outside them
 * and their turns into the spine don't cross. Gives back each line's lane, 0 being nearest.
 */
export function assignLanes(lines: { top: number; bottom: number }[]): number[] {
	const lanes: number[] = [];
	const taken: { top: number; bottom: number }[][] = [];
	const order = lines.map((_, i) => i).sort((a, b) => lines[b].top - lines[a].top);

	for (const i of order) {
		const line = lines[i];
		let lane = taken.findIndex((inLane) =>
			inLane.every((other) => line.bottom <= other.top || other.bottom <= line.top)
		);
		if (lane === -1) lane = taken.push([]) - 1;
		taken[lane].push(line);
		lanes[i] = lane;
	}

	return lanes;
}
