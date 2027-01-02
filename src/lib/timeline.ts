/** A month as `YYYY-MM` */
export type Month = `${number}-${number}`;

export type Span = {
	start: Month;
	/** Left out while it's still going */
	end?: Month;
};

/** Without dates of its own, for one I don't remember them for, when its entry has some */
export type Role = { title: string } & Partial<Span>;

export type TimelineEntry = {
	/** Work goes on the Day jobs side; everything else is After hours */
	kind: 'work' | 'open-source' | 'side-project' | 'music';
	/** The company, or the project */
	name: string;
	href?: string;
	/** Its logo, served from `static/` */
	logo?: string;
	location?: string;
	/** Newest first. A project's role is what I did there. */
	roles: Role[];
	/** The whole time it covers, when its roles don't say */
	dates?: Span;
	/** A one-off, like a package's first release: a moment, not a span, so it has no end */
	milestone?: boolean;
	summary?: string;
	/** More places to find it, besides `href` */
	links?: { label: string; href: string }[];
};

/**
 * Jobs (from LinkedIn), the open source and side projects I've done outside of work (from
 * GitHub), and music. Open source done for a job (all the Braintree repos) belongs to the job.
 */
export const timeline: TimelineEntry[] = [
	{
		kind: 'work',
		name: 'Apple Store',
		href: 'https://www.apple.com/',
		logo: '/timeline-logos/apple.png',
		location: 'Oakbrook, IL',
		roles: [
			{ title: 'Genius Admin' },
			{ title: 'Technical Specialist' },
			{ title: 'Sales Specialist' }
		],
		dates: { start: '2010-06', end: '2012-09' },
		summary:
			"I helped people buy Apple products, then helped people fix their Apple products, then helped Apple technicians fix people's Apple products."
	},
	{
		kind: 'work',
		name: 'Splice',
		href: 'https://splice.com',
		logo: '/timeline-logos/splice.png',
		location: 'Remote',
		roles: [{ title: 'Senior Software Engineer', start: '2024-01' }],
		summary:
			"Joined the team responsible for maintaining Splice's website. Migrated it from one frontend framework to another (Svelte!), maintained a complex routing layer for Splice's various pieces of the website, and re-learned how to be a developer in the age of agentic development."
	},
	{
		kind: 'work',
		name: 'Bandcamp',
		href: 'https://bandcamp.com',
		logo: '/timeline-logos/bandcamp.png',
		location: 'Remote',
		roles: [{ title: 'Senior Software Engineer', start: '2023-03', end: '2023-10' }],
		summary:
			'Worked on the Sellers Tools team to make sure Bandcamp and their sellers were compliant with all sales and tax regulations.'
	},
	{
		kind: 'open-source',
		name: 'Commander Spellbook',
		href: 'https://github.com/SpaceCowMedia/commander-spellbook-site/pulls?q=is%3Apr+state%3Aclosed+author%3Acrookedneighbor',
		logo: '/timeline-logos/commander-spellbook.svg',
		roles: [{ title: 'Contributor', start: '2020-10', end: '2023-03' }],
		summary:
			'Helped build the modern version of the site for finding Magic: The Gathering Commander combos.'
	},
	{
		kind: 'side-project',
		name: 'Scryfall Tagger',
		href: 'https://tagger.scryfall.com',
		logo: '/timeline-logos/scryfall-tagger.png',
		location: 'The Blind Eternities',
		roles: [{ title: 'Maintainer', start: '2019-10' }],
		summary:
			"Maintain the development of Scryfall's Tagger platform, where Magic enthusiasts can tag features of artwork and cards."
	},
	{
		kind: 'work',
		name: 'Braintree/PayPal',
		href: 'https://www.braintreepayments.com',
		logo: '/timeline-logos/paypal.png',
		location: 'Chicago, IL',
		roles: [
			{ title: 'Software Engineering Manager', start: '2022-05', end: '2023-03' },
			{ title: 'Software Engineer, Staff 1', start: '2021-07', end: '2022-05' },
			{ title: 'Senior Software Engineer', start: '2018-04', end: '2021-07' },
			{ title: 'Software Engineer', start: '2015-03', end: '2018-04' }
		],
		summary:
			'Built Braintree’s open source web payment libraries, including Drop-in UI, card-validator and credit-card-type.'
	},
	{
		kind: 'open-source',
		name: 'Habitica',
		href: 'https://github.com/HabitRPG/habitica/pulls?q=is%3Apr+state%3Aclosed+author%3Acrookedneighbor',
		logo: '/timeline-logos/habitica.png',
		roles: [{ title: 'Maintainer', start: '2014-07', end: '2017-11' }],
		summary:
			'Made nearly 3,000 commits to the open source habit tracker that plays like an RPG. Bolstered the test infrastructure and became an app admin and maintainer from 2015-2017.'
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
		href: 'https://www.crossway.org',
		logo: '/timeline-logos/crossway.png',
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
			'A Node library for Amplitude’s analytics API, transferred to another maintainer after four years and still downloaded hundreds of thousands of times a year.'
	}
];

// The helpers for dates and laying the timeline out, kept apart from the data above
export * from './timeline-helpers.js';
