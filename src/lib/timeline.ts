/** A month as `YYYY-MM` */
export type Month = `${number}-${number}`;

export type Role = {
	title: string;
	start: Month;
	/** Left out while it's still going */
	end?: Month;
};

/** One thing made under an entry, like a game made for a jam */
export type TimelineItem = {
	name: string;
	href: string;
	/** When it came out */
	month: Month;
	blurb: string;
};

export type TimelineEntry = {
	kind: 'work' | 'open-source' | 'games';
	/** The company, or the project */
	name: string;
	href?: string;
	location?: string;
	/** Newest first. A project's role is what I did there. */
	roles: Role[];
	summary?: string;
	/** Newest first */
	items?: TimelineItem[];
};

/**
 * Jobs (from LinkedIn), the open source I've done outside of work (from GitHub) and my
 * jam games (from itch.io).
 * Open source done for a job (all the Braintree repos) belongs to the job.
 */
export const timeline: TimelineEntry[] = [
	{
		kind: 'games',
		name: 'Very tiny games',
		href: 'https://bladebarringer.itch.io/',
		roles: [{ title: 'Game jams', start: '2026-05' }],
		summary:
			'Tiny games made in a few hours for game jams, mostly the 3 hour Trijam, often with friends and family.',
		items: [
			{
				name: 'You Are the Intrusive Thought',
				href: 'https://bladebarringer.itch.io/you-are-the-intrusive-thought',
				month: '2026-12',
				blurb: 'Play as the intrusive thought. It’s weird.'
			},
			{
				name: 'Forensic Sketch Artist',
				href: 'https://bladebarringer.itch.io/forensic-sketch-artist',
				month: '2026-11',
				blurb: 'Sketch the killer from a witness’s description.'
			},
			{
				name: 'Party Escape',
				href: 'https://bladebarringer.itch.io/party-escape',
				month: '2026-11',
				blurb: 'An introvert’s worst nightmare: caught at a party, desperate to escape.'
			},
			{
				name: 'Grandma and the Mission to Mars',
				href: 'https://bladebarringer.itch.io/grandma-and-the-mission-to-mars',
				month: '2026-10',
				blurb: 'Help grandma feed the aliens cookies.'
			},
			{
				name: 'But when you close your eye',
				href: 'https://bladebarringer.itch.io/but-when-you-close-your-eye',
				month: '2026-10',
				blurb: 'Navigate a maze as a wall with an eye.'
			},
			{
				name: 'Tearful',
				href: 'https://bladebarringer.itch.io/tearful',
				month: '2026-09',
				blurb: 'Made for Trijam #390.'
			},
			{
				name: 'Afrogalypse',
				href: 'https://bladebarringer.itch.io/afrogalypse',
				month: '2026-09',
				blurb: 'It’s the end of the world. You’re a frog and you’re hungry.'
			},
			{
				name: 'Big Smile Stokely Bear',
				href: 'https://bladebarringer.itch.io/big-smile-stokely-bear',
				month: '2026-08',
				blurb: 'Feed the bear, before he eats you.'
			},
			{
				name: 'Moog Moves to the Moon',
				href: 'https://bladebarringer.itch.io/moog-moves-to-the-moon',
				month: '2026-07',
				blurb: 'Help Moog the dust bunny move to the Moon.'
			},
			{
				name: 'Doodle Dot',
				href: 'https://bladebarringer.itch.io/doodle-dot',
				month: '2026-05',
				blurb: 'Connect the dots without running into any obstacles.'
			}
		]
	},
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
		kind: 'open-source',
		name: 'scryfall-client',
		href: 'https://github.com/crookedneighbor/scryfall-client',
		roles: [{ title: 'Author', start: '2018-03' }],
		summary: 'A JavaScript client for the Scryfall API.'
	},
	{
		kind: 'open-source',
		name: 'markdown-it-link-attributes',
		href: 'https://github.com/crookedneighbor/markdown-it-link-attributes',
		roles: [{ title: 'Author', start: '2016-08' }],
		summary: 'A markdown-it plugin for adding attributes to links.'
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
	},
	{
		kind: 'work',
		name: 'Crooked Neighbor LLC',
		roles: [{ title: 'Web Developer', start: '2011-11', end: '2015-03' }],
		summary: 'Freelance web development, including for WeDeliver, a Chicago startup.'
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

/** Newest start first, so the timeline reads from now back */
export function sortTimeline(entries: TimelineEntry[]): TimelineEntry[] {
	return [...entries].sort((a, b) => entrySpan(b).start.localeCompare(entrySpan(a).start));
}
