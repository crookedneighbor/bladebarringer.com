/**
 * Reads my jam games off itch.io's pages, for `scripts/update-games.ts`. itch.io has no API for
 * a profile's games or a jam's results without a key, so this reads the HTML.
 */
import type { Game } from '../games.js';

export const ITCH_USER = 'bladebarringer';

const entities: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' '
};

export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
		if (code.startsWith('#x') || code.startsWith('#X')) {
			return String.fromCodePoint(parseInt(code.slice(2), 16));
		}
		if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
		return entities[code.toLowerCase()] ?? match;
	});
}

function textOf(html: string): string {
	return decodeEntities(html.replace(/<[^>]+>/g, ''))
		.replace(/\s+/g, ' ')
		.trim();
}

/** The links to each game on an itch.io profile page, in the order it lists them */
export function parseProfile(html: string, user = ITCH_USER): string[] {
	const links = html.matchAll(new RegExp(`href="(https://${user}\\.itch\\.io/[a-z0-9-]+)"`, 'g'));
	return [...new Set([...links].map(([, href]) => href))];
}

/** Each game's cover on an itch.io profile page, cropped to 315 by 250, by the game's link */
export function parseCovers(html: string, user = ITCH_USER): Map<string, string> {
	const covers = html.matchAll(
		new RegExp(
			`<a href="(https://${user}\\.itch\\.io/[a-z0-9-]+)"[^>]*><img[^>]* data-lazy_src="([^"]+)"`,
			'g'
		)
	);
	return new Map([...covers].map(([, href, cover]) => [href, decodeEntities(cover)]));
}

/** What a game's cover is called in `static/game-covers`: its name in its link, and its type */
export function coverFile(href: string, cover: string): string {
	const extension = new URL(cover).pathname.match(/\.(png|jpe?g|gif|webp)$/i)?.[1] ?? 'png';
	return `${new URL(href).pathname.slice(1)}.${extension.toLowerCase()}`;
}

export type GamePage = {
	name: string;
	blurb: string;
	/** The jam it was entered in, if it was */
	jam?: { name: string; href: string; slug: string; theme?: string };
};

/** A game's description, a line of text for each of its paragraphs, list items and breaks */
function descriptionLines(html: string): string[] {
	const start = html.indexOf('class="formatted_description');
	if (start === -1) return [];
	const description = html.slice(html.indexOf('>', start) + 1).split(/<div class="|<\/div>/)[0];
	return description
		.split(/<br\s*\/?>|<\/p>|<\/li>/)
		.map(textOf)
		.filter(Boolean);
}

/** The jam's theme, if a game's description says it: `theme "Run"` or `Theme: Run` */
export function findTheme(lines: string[]): string | undefined {
	for (const line of lines) {
		const theme = line.match(/\btheme\b:?\s*["“]([^"”]+)["”]/i) ?? line.match(/\btheme:\s*(.+)$/i);
		if (theme) return theme[1].trim();
	}
	return undefined;
}

/**
 * A game's own page: its name, its tagline (or without one, its description's first
 * sentence), and the jam it was entered in, with the jam's theme if its description says it
 */
export function parseGamePage(html: string): GamePage {
	const name = html.match(/<h1[^>]*class="game_title"[^>]*>(.*?)<\/h1>/s)?.[1] ?? '';
	const tagline = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
	const lines = descriptionLines(html);
	// The entry's link with the jam's name in it; its "rate" button has a class
	const jam = html.match(/<a href="(https:\/\/itch\.io\/jam\/([^/"]+)\/rate\/\d+)">([^<]+)<\/a>/);
	const theme = findTheme(lines);

	return {
		name: textOf(name),
		blurb: textOf(tagline) || (lines[0]?.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? lines[0] ?? ''),
		jam: jam
			? {
					name: shortJamName(textOf(jam[3])),
					href: jam[1],
					slug: jam[2],
					...(theme && { theme })
				}
			: undefined
	};
}

/**
 * A jam's name without its tagline or its host: "Trijam #401: The 3 hour game jam" is
 * "Trijam #401", and "GameDev Insiders - Tiny Game Jam" is "Tiny Game Jam"
 */
export function shortJamName(name: string): string {
	const [title] = name.split(':');
	return title.split(' - ').at(-1)!.trim();
}

export type JamPage = {
	/** When entries were due, as `YYYY-MM-DD` */
	end: string;
	/** When rating closed and the results came out, as `YYYY-MM-DD HH:MM:SS` in UTC */
	votingEnd?: string;
};

export function parseJamPage(html: string): JamPage | undefined {
	const end = html.match(/"end_date":"(\d{4}-\d{2}-\d{2})/)?.[1];
	if (!end) return undefined;
	return { end, votingEnd: html.match(/"voting_end_date":"([^"]+)"/)?.[1] };
}

/** "How well does the game fit the themes?" is "Theme"; "Polish – Did the slice…" is "Polish" */
export function shortCategory(name: string): string {
	if (/theme/i.test(name)) return 'Theme';
	return name.split(/ [-–] |\?/)[0].trim();
}

/** How an entry placed, from its page in the jam, or nothing if the results aren't out */
export function parseResults(html: string, jamSlug: string): Pick<Game, 'rank' | 'best'> {
	const of = html.match(/<div class="stat_value">(\d+)<\/div><div class="stat_label">Entries</);
	const table = html.match(/class="[^"]*ranking_results_table[^"]*">(.*?)<\/table>/s)?.[1];
	if (!of || !table) return {};

	const rows = [...table.matchAll(/<tr><td>(.*?)<\/td><td>#(\d+)<\/td>/gs)].map(
		([, cell, rank]) => ({
			cell,
			name: textOf(cell),
			rank: Number(rank)
		})
	);

	// Some jams add an "Overall" across every category, unlinked; otherwise it's the category
	// linking to the jam's main results
	const overall =
		rows.find((row) => !row.cell.includes('<a') && row.name === 'Overall') ??
		rows.find((row) => row.cell.includes(`href="/jam/${jamSlug}/results"`));
	if (!overall) return {};

	const categories = rows.filter((row) => row !== overall && !/overall/i.test(row.name));
	const best = categories.sort((a, b) => a.rank - b.rank)[0];

	return {
		rank: { overall: overall.rank, of: Number(of[1]) },
		...(best &&
			best.rank < overall.rank && {
				best: { category: shortCategory(best.name), rank: best.rank }
			})
	};
}

/** The games already in `src/lib/games.ts`, hidden or not, by their itch.io links */
export function listedGames(source: string): Set<string> {
	return new Set(
		[...source.matchAll(/href: ['"](https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+)['"]/g)].map(
			([, href]) => href
		)
	);
}

/**
 * A game as it's written into `src/lib/games.ts`, with TODOs for what's missing. A new one
 * (`review`, as the monthly update adds them) also gets TODOs to check what was read off
 * itch.io; one saved from the timeline editor has been checked.
 */
export function gameSource(game: Game, { review = true } = {}): string {
	const lines = [
		...(review
			? [
					'// TODO: check its name and blurb, from its itch.io page; to keep it off the timeline,',
					'// give it `hidden: true`'
				]
			: []),
		`name: ${JSON.stringify(game.name)},`,
		`href: ${JSON.stringify(game.href)},`,
		`month: ${JSON.stringify(game.month)},`,
		`blurb: ${JSON.stringify(game.blurb)},`
	];
	if (game.cover) lines.push(`cover: ${JSON.stringify(game.cover)},`);
	else if (review) lines.push('// TODO: add its cover, in `static/game-covers`');
	if (!game.jam.theme) lines.push("// TODO: add the jam's theme");
	else if (review) lines.push("// TODO: check the jam's theme, found in its description");
	lines.push(
		`jam: { name: ${JSON.stringify(game.jam.name)}, href: ${JSON.stringify(game.jam.href)}${
			game.jam.theme ? `, theme: ${JSON.stringify(game.jam.theme)}` : ''
		} },`
	);
	if (game.rank) {
		lines.push(`rank: { overall: ${game.rank.overall}, of: ${game.rank.of} },`);
	} else {
		lines.push("// TODO: add its placing once the jam's results are out");
	}
	if (game.best) {
		lines.push(
			`best: { category: ${JSON.stringify(game.best.category)}, rank: ${game.best.rank} },`
		);
	}
	if (game.hidden) lines.push('hidden: true,');
	return `\t{\n${lines.map((line) => `\t\t${line}`).join('\n')}\n\t},\n`;
}

const LIST_START = 'export const games: Game[] = [\n';

/** `src/lib/games.ts` with new games' entries at the top of the list */
export function addGames(source: string, entries: string[]): string {
	const at = source.indexOf(LIST_START);
	if (at === -1) throw new Error(`Couldn't find \`${LIST_START.trim()}\` to add games to`);
	const start = at + LIST_START.length;
	return source.slice(0, start) + entries.join('') + source.slice(start);
}
