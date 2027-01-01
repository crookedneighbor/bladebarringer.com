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
	/** The link at the bottom; the year the timeline goes back to comes after it */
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
	digLink: 'Keep digging, down to',
	years: [
		{
			year: '2027',
			title: 'Fourth year at Splice',
			text: '???',
			logo: '/timeline-logos/splice.png'
		},
		{
			year: '2026',
			title: 'Third year at Splice',
			text: 'Agentic development.',
			logo: '/timeline-logos/splice.png'
		},
		{
			year: '2025',
			title: 'Second year at Splice',
			text: 'Plus a fix to Svelte’s dev mode warnings in March, which had been breaking payment iframes.',
			logo: '/timeline-logos/splice.png'
		},
		{
			year: '2024',
			title: 'Started at Splice',
			text: 'Senior Software Engineer, from January.',
			logo: '/timeline-logos/splice.png'
		}
	]
};
