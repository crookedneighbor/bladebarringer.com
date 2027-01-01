/** What I was working on in a year, next to that year's playlist */
export type YearNote = {
	/** Goes with the playlist for the same year */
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
		},
		{
			year: '2023',
			title: 'Eight years at Braintree, then Bandcamp',
			text: 'Left Braintree/PayPal in March for Bandcamp, until October.',
			logo: '/timeline-logos/bandcamp.png'
		},
		{
			year: '2022',
			title: 'Became an engineering manager',
			text: 'At Braintree/PayPal, in May. After hours, Commander Spellbook.',
			logo: '/timeline-logos/paypal.png'
		}
	]
};
