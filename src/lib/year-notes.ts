/** What I was working on in a year, next to that year's playlist on the home page */
export type YearNote = {
	title: string;
	text: string;
	/** The name of the timeline entry whose logo goes with it */
	entry: string;
};

/** By year. Each playlist's year should have one. */
export const yearNotes: Record<string, YearNote> = {
	'2025': {
		title: 'Second year at Splice',
		text: 'Plus a fix to Svelte’s dev mode warnings in March, which had been breaking payment iframes.',
		entry: 'Splice'
	},
	'2024': {
		title: 'Started at Splice',
		text: 'Senior Software Engineer, from January.',
		entry: 'Splice'
	},
	'2023': {
		title: 'Eight years at Braintree, then Bandcamp',
		text: 'Left Braintree/PayPal in March for Bandcamp, until October.',
		entry: 'Bandcamp'
	},
	'2022': {
		title: 'Became an engineering manager',
		text: 'At Braintree/PayPal, in May. After hours, Commander Spellbook.',
		entry: 'Braintree/PayPal'
	}
};
