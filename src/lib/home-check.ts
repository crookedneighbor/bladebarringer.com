import type { HomeContent } from './home.js';

/** Trimmed, with what's blank left out, the way it's saved */
export function cleanHome(home: HomeContent): HomeContent {
	const blank = (text?: string) => text?.trim() || undefined;
	return {
		heading: home.heading.trim(),
		intro: home.intro.trim(),
		timelineCaption: home.timelineCaption.trim(),
		playlistsCaption: home.playlistsCaption.trim(),
		digLink: home.digLink.trim(),
		years: home.years
			.map(({ year, title, text, logo }) => ({
				year,
				title: title.trim(),
				text: blank(text),
				logo: blank(logo)
			}))
			.filter(({ title, text, logo }) => title || text || logo)
			.sort((a, b) => b.year.localeCompare(a.year))
	};
}

/** What's wrong with the home page's words, if anything, before they're saved */
export function checkHome(home: HomeContent): string[] {
	const problems: string[] = [];
	if (!home.heading.trim()) problems.push('The heading’s blank');
	if (!home.intro.trim()) problems.push('The intro’s blank');
	if (!home.digLink.trim()) problems.push('The link at the bottom needs some words');

	const years = new Set<string>();
	for (const { year, title, logo } of home.years) {
		if (!/^\d{4}$/.test(year)) problems.push(`"${year}" isn’t a year`);
		if (years.has(year)) problems.push(`${year} is there twice`);
		years.add(year);
		if (!title.trim()) problems.push(`${year} needs a title`);
		if (logo && !logo.startsWith('/')) problems.push(`${year}: its logo should start with a /`);
	}
	return problems;
}
