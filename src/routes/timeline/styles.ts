/** Whether something stands out, or dims for something else that does */
export type Emphasis = 'rest' | 'lit' | 'dim';

/** How Markdown in a summary is styled: its links like the rest, and room between paragraphs */
export const MARKDOWN =
	'[&_a]:underline [&_a]:decoration-current/40 [&_a]:decoration-2 [&_a]:underline-offset-4 hover:[&_a]:decoration-current [&_code]:text-[0.9em] [&_ol]:list-decimal [&_ol]:pl-5 [&_p+*]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul+*]:mt-2 [&_ol+*]:mt-2';

export const FADE = 'transition duration-150 motion-reduce:transition-none';

/** A card, before its color */
export const CARD = 'flex flex-col gap-1.5 border-2 px-5 py-4 text-dream-navy sm:px-6 sm:py-5';

/** Jobs are mint cards; everything after hours is cream */
export const cardClasses = {
	work: 'border-dream-mint bg-dream-mint',
	'open-source': 'border-dream-cream bg-dream-cream',
	'side-project': 'border-dream-cream bg-dream-cream',
	music: 'border-dream-cream bg-dream-cream'
};

export const cardEmphasis: Record<Emphasis, string> = {
	rest: '',
	lit: 'outline-2 outline-offset-4 outline-dream-cream',
	dim: 'opacity-30'
};

/** A line joining a card to the spine */
export const markEmphasis: Record<Emphasis, string> = {
	rest: 'bg-dream-mint',
	lit: 'z-20 bg-dream-cream',
	dim: 'bg-dream-mint opacity-30'
};

/** A game, contribution or playlist, which are lines rather than cards */
export const lineClasses: Record<Emphasis, string> = {
	rest: 'text-dream-cream',
	lit: 'text-dream-mint',
	dim: 'text-dream-cream opacity-30'
};
