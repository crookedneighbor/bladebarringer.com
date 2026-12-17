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
	/** Its logo, served from `static/` */
	logo?: string;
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

/** A tiny game made for a game jam */
export type Game = {
	name: string;
	href: string;
	/** When it came out */
	month: Month;
	/** What it's about, in a line */
	blurb: string;
	jam: {
		name: string;
		/** What everyone made a game about, when it's known */
		theme?: string;
		/** Its entry in the jam, with its ratings and comments */
		href: string;
	};
	/** How it placed overall, out of how many entries */
	rank: { overall: number; of: number };
	/** Its best placing in one category, when that beat its overall placing */
	best?: { category: string; rank: number };
};

/**
 * Tiny games made for game jams, newest first, with how each placed in its jam's ratings
 * (from itch.io). Trijam is the 3 hour game jam; Tiny Game Jam is GameDev Insiders'.
 */
export const games: Game[] = [
	{
		name: 'You Are the Intrusive Thought',
		href: 'https://bladebarringer.itch.io/you-are-the-intrusive-thought',
		month: '2026-12',
		blurb: 'Play as the intrusive thought. It’s weird.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #401', href: 'https://itch.io/jam/trijam-401/rate/5526252' },
		rank: { overall: 2, of: 10 },
		best: { category: 'Gameplay', rank: 1 }
	},
	{
		name: 'Forensic Sketch Artist',
		href: 'https://bladebarringer.itch.io/forensic-sketch-artist',
		month: '2026-11',
		blurb: 'Sketch the killer from a witness’s description.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #399', href: 'https://itch.io/jam/trijam-399/rate/5415259' },
		rank: { overall: 7, of: 17 },
		best: { category: 'Gameplay', rank: 6 }
	},
	{
		name: 'Party Escape',
		href: 'https://bladebarringer.itch.io/party-escape',
		month: '2026-11',
		blurb: 'An introvert’s worst nightmare: caught at a party, desperate to escape.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #397', href: 'https://itch.io/jam/trijam-397/rate/5317603' },
		rank: { overall: 6, of: 18 },
		best: { category: 'Audio', rank: 1 }
	},
	{
		name: 'Grandma and the Mission to Mars',
		href: 'https://bladebarringer.itch.io/grandma-and-the-mission-to-mars',
		month: '2026-10',
		blurb: 'Help grandma feed the aliens cookies.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #394', href: 'https://itch.io/jam/trijam-394/rate/5176535' },
		rank: { overall: 8, of: 17 },
		best: { category: 'Visuals', rank: 4 }
	},
	{
		name: 'But when you close your eye',
		href: 'https://bladebarringer.itch.io/but-when-you-close-your-eye',
		month: '2026-10',
		blurb: 'Navigate a maze as a wall with an eye.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #393', href: 'https://itch.io/jam/trijam-393/rate/5143118' },
		rank: { overall: 30, of: 51 },
		best: { category: 'Theme', rank: 3 }
	},
	{
		name: 'Tearful',
		href: 'https://bladebarringer.itch.io/tearful',
		month: '2026-09',
		blurb: 'Made for Trijam #390.',
		jam: {
			name: 'Trijam #390',
			href: 'https://itch.io/jam/trijam-390/rate/5034673',
			theme: 'Run for Your Life'
		},
		rank: { overall: 10, of: 24 },
		best: { category: 'Gameplay', rank: 8 }
	},
	{
		name: 'Afrogalypse',
		href: 'https://bladebarringer.itch.io/afrogalypse',
		month: '2026-09',
		blurb: 'It’s the end of the world. You’re a frog and you’re hungry.',
		jam: {
			name: 'Trijam #388',
			href: 'https://itch.io/jam/trijam-388/rate/4973314',
			theme: '3 minutes till the end of the world'
		},
		rank: { overall: 18, of: 45 },
		best: { category: 'Audio', rank: 2 }
	},
	{
		name: 'Big Smile Stokely Bear',
		href: 'https://bladebarringer.itch.io/big-smile-stokely-bear',
		month: '2026-08',
		blurb: 'Feed the bear, before he eats you.',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #385', href: 'https://itch.io/jam/trijam-385/rate/4901742' },
		rank: { overall: 16, of: 34 },
		best: { category: 'Theme', rank: 8 }
	},
	{
		name: 'Moog Moves to the Moon',
		href: 'https://bladebarringer.itch.io/moog-moves-to-the-moon',
		month: '2026-07',
		blurb: 'Help Moog the dust bunny move to the Moon.',
		// TODO: add the jam's theme
		jam: { name: 'Tiny Game Jam', href: 'https://itch.io/jam/tiny-game-jam-7-17/rate/4797661' },
		rank: { overall: 3, of: 12 },
		best: { category: 'Theme', rank: 1 }
	},
	{
		name: 'Doodle Dot',
		href: 'https://bladebarringer.itch.io/doodle-dot',
		month: '2026-05',
		blurb: 'Connect the dots without running into any obstacles.',
		// TODO: add the jam's theme
		jam: { name: 'Tiny Game Jam', href: 'https://itch.io/jam/tiny-game-jam-5-26/rate/4613123' },
		rank: { overall: 10, of: 37 },
		best: { category: 'Theme', rank: 5 }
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
