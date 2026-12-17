/** A month as `YYYY-MM` */
export type Month = `${number}-${number}`;

export type Role = {
	title: string;
	start: Month;
	/** Left out while it's still going */
	end?: Month;
};

export type TimelineEntry = {
	/** Work goes on the Day jobs side; everything else is After hours */
	kind: 'work' | 'open-source' | 'music';
	/** The company, or the project */
	name: string;
	href?: string;
	/** Its logo, served from `static/` */
	logo?: string;
	location?: string;
	/** Newest first. A project's role is what I did there. */
	roles: Role[];
	/** A one-off, like a package's first release: a moment, not a span, so it has no end */
	milestone?: boolean;
	summary?: string;
	/** More places to find it, besides `href` */
	links?: { label: string; href: string }[];
};

/**
 * Jobs (from LinkedIn), the open source I've done outside of work (from GitHub), and music.
 * Open source done for a job (all the Braintree repos) belongs to the job.
 */
export const timeline: TimelineEntry[] = [
	{
		kind: 'work',
		name: 'Splice',
		logo: '/timeline-logos/splice.png',
		href: 'https://splice.com',
		location: 'Remote',
		roles: [{ title: 'Senior Frontend Developer', start: '2024-01' }]
	},
	{
		kind: 'work',
		name: 'Bandcamp',
		logo: '/timeline-logos/bandcamp.png',
		href: 'https://bandcamp.com',
		location: 'Remote',
		roles: [{ title: 'Senior Software Engineer', start: '2023-03', end: '2023-10' }]
	},
	{
		kind: 'open-source',
		name: 'Commander Spellbook',
		logo: '/timeline-logos/commander-spellbook.svg',
		href: 'https://github.com/SpaceCowMedia/commander-spellbook-site',
		roles: [{ title: 'Contributor', start: '2020-10', end: '2023-03' }],
		summary:
			'Helped build the modern version of the site for finding Magic: The Gathering Commander combos, with 60+ merged pull requests.'
	},
	{
		kind: 'open-source',
		name: 'Scryfall Tagger',
		logo: '/timeline-logos/scryfall-tagger.png',
		href: 'https://tagger.scryfall.com',
		roles: [{ title: 'Contributor', start: '2019-10' }],
		summary:
			'Help Magic players tag artwork and cards on Scryfall: 200+ merged pull requests to Tagger, plus work on the main site and its art-guessing game.'
	},
	{
		kind: 'work',
		name: 'Braintree/PayPal',
		logo: '/timeline-logos/paypal.png',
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
		logo: '/timeline-logos/habitica.png',
		href: 'https://github.com/HabitRPG/habitica',
		roles: [{ title: 'Repo admin', start: '2014-07', end: '2017-11' }],
		summary:
			'Made nearly 3,000 commits to the open source habit tracker that plays like an RPG, and became a repo admin in 2014.'
	},
	{
		kind: 'music',
		name: 'Tallahassee Turns Ten',
		href: 'https://tallahasseeturnsten.com/',
		logo: '/timeline-logos/tallahassee-turns-ten.jpg',
		roles: [{ title: 'Producer', start: '2012-11' }],
		milestone: true,
		summary:
			'A Mountain Goats cover album for Tallahassee’s tenth birthday: fifteen bands, including Kimya Dawson, Laura Stevenson, Jeffrey Lewis, AJJ and Bomb the Music Industry!, covering its fourteen songs and a b-side. Funded on Kickstarter, with its profits going to Farm Sanctuary.',
		links: [
			{
				label: 'Listen on Bandcamp',
				href: 'https://crookedneighbor.bandcamp.com/album/tallahassee-turns-ten'
			}
		]
	},
	{
		kind: 'work',
		name: 'Crossway',
		logo: '/timeline-logos/crossway.png',
		href: 'https://www.crossway.org',
		location: 'Wheaton, IL',
		roles: [{ title: 'IT Support', start: '2012-09', end: '2015-03' }],
		summary:
			'Set up and supported employees’ Macs, PCs, printers, tablets and phones, and troubleshot software and hardware.'
	}
];

/**
 * A smaller piece of open source: a fix to someone else's project, or a little library of my
 * own. These go on the timeline as a line each, not a card.
 */
export type Contribution = {
	name: string;
	href: string;
	start: Month;
	/** Left out for a one-off, like a single fix */
	end?: Month;
	/** A line on what it was */
	summary: string;
};

/** Newest first, from GitHub and npm */
export const contributions: Contribution[] = [
	{
		name: 'Svelte',
		href: 'https://github.com/sveltejs/svelte/pull/15577',
		start: '2025-03',
		summary: 'Fixed Svelte’s dev mode warnings breaking third-party payment iframes.'
	},
	{
		name: 'Slack Node SDK',
		href: 'https://github.com/slackapi/node-slack-sdk/pull/232',
		start: '2016-08',
		summary: 'Added support for Incoming Webhooks to Slack’s official Node SDK.'
	},
	{
		name: 'markdown-it plugins',
		href: 'https://github.com/crookedneighbor?tab=repositories&q=markdown-it',
		start: '2016-04',
		end: '2023-01',
		summary:
			'link-attributes, linkify-images and link-target. link-attributes is downloaded millions of times a year.'
	},
	{
		name: 'amplitude',
		href: 'https://github.com/crookedneighbor/amplitude',
		start: '2015-06',
		end: '2019-07',
		summary:
			'A Node library for Amplitude’s analytics API, handed on after four years and still downloaded hundreds of thousands of times a year.'
	}
];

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
