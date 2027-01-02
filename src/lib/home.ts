/** What I was working on in a year, next to that year's playlist if it has one */
export type YearNote = {
	year: string;
	title: string;
	text?: string;
	/** Served from `static/` */
	logo?: string;
};

export type HomeContent = {
	/** Markdown, like the intro, where `==word==` is a word whose letters can be picked up */
	heading: string;
	/** Its links are ledges the characters can stand on. A new line in it is one on the page. */
	intro: string;
	/** Under the Timeline and Playlists headings */
	timelineCaption: string;
	playlistsCaption: string;
	/** The link to the timeline at the bottom */
	digLink: string;
	/** The years under the grass */
	years: YearNote[];
};

/** The words on the home page. To edit them on the page, run the dev server. */
export const home: HomeContent = {
	heading: 'Hi, my name is ==Blade==.',
	intro:
		'==During== the day, I write ==software== for a [music technology company](https://splice.com). In my spare time, I ==help== [Magic](https://magic.wizards.com/) players [categorize artwork and cards](https://tagger.scryfall.com/) and make [very tiny games](https://bladebarringer.itch.io/) with my ==friends==.\nFind me [listening to music](https://bandcamp.com/crookedneighbor), ==reading== [Squirrel Girl](https://en.wikipedia.org/wiki/The_Unbeatable_Squirrel_Girl) or ==playing== [Deltarune](https://deltarune.com/).',
	timelineCaption: 'What I was working on',
	playlistsCaption: 'What I was listening to',
	digLink: 'See more of the Timeline',
	years: [
		{ year: '2027', title: 'TBD', text: '???', logo: '/timeline-logos/splice.png' },
		{
			year: '2026',
			title: 'The Year of Agentic Development',
			text: 'Relearned my entire way of working at Splice and built 10 tiny games in my free time.',
			logo: '/timeline-logos/splice.png'
		},
		{
			year: '2025',
			title: 'Another year at Splice',
			text: 'Plus a fix to Svelte, and the very start of learning game development.',
			logo: '/timeline-logos/splice.png'
		},
		{
			year: '2024',
			title: 'Started at Splice',
			text: 'Started as a Senior Software Engineer at Splice. New job, new diagnoses, new everything.',
			logo: '/timeline-logos/splice.png'
		}
	]
};
