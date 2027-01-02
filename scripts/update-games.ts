/**
 * Adds any jam games on my itch.io profile that aren't in `src/lib/games.ts` yet to the top of
 * its list, with TODOs for what to check or fill in, and saves their covers. Run monthly by
 * `.github/workflows/update-games.yml`, which opens a pull request with them.
 *
 *   node scripts/update-games.ts
 *
 * GAMES_FILE: the file to update, `src/lib/games.ts` by default
 * COVERS_DIR: where to save their covers, `static/game-covers` by default
 * SUMMARY_FILE: if set, a Markdown list of what was added is written to it, for the pull request
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	ITCH_USER,
	addGames,
	coverFile,
	gameSource,
	listedGames,
	parseCovers,
	parseGamePage,
	parseJamPage,
	parseProfile,
	parseResults
} from '../src/lib/server/itch.ts';
import type { Game } from '../src/lib/games.ts';

const gamesFile = process.env.GAMES_FILE ?? 'src/lib/games.ts';
const coversDir = process.env.COVERS_DIR ?? 'static/game-covers';
const summaryFile = process.env.SUMMARY_FILE;

async function fetchOk(url: string): Promise<Response> {
	const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (site updater)' } });
	if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
	return response;
}

async function fetchPage(url: string): Promise<string> {
	return (await fetchOk(url)).text();
}

/** Saves a game's cover, and gives its path on the site */
async function saveCover(href: string, url: string): Promise<string> {
	const file = coverFile(href, url);
	const image = await (await fetchOk(url)).arrayBuffer();
	mkdirSync(coversDir, { recursive: true });
	writeFileSync(join(coversDir, file), Buffer.from(image));
	return `/game-covers/${file}`;
}

/** A new game's entry, or why it isn't one */
async function readGame(href: string): Promise<Game | string> {
	const page = parseGamePage(await fetchPage(href));
	if (!page.jam) return 'not entered in a jam';

	const jamUrl = `https://itch.io/jam/${page.jam.slug}`;
	const jam = parseJamPage(await fetchPage(jamUrl));
	if (!jam) throw new Error(`${jamUrl}: couldn't find when the jam ended`);

	const resultsOut = jam.votingEnd && new Date(`${jam.votingEnd}Z`) < new Date();
	const results = resultsOut ? parseResults(await fetchPage(page.jam.href), page.jam.slug) : {};

	return {
		name: page.name,
		href,
		month: jam.end.slice(0, 7) as Game['month'],
		blurb: page.blurb,
		jam: {
			name: page.jam.name,
			href: page.jam.href,
			...(page.jam.theme && { theme: page.jam.theme })
		},
		...results
	};
}

const source = readFileSync(gamesFile, 'utf8');
const listed = listedGames(source);
const profile = await fetchPage(`https://${ITCH_USER}.itch.io/`);
const covers = parseCovers(profile);
const unlisted = parseProfile(profile).filter((href) => !listed.has(href));

const added: Game[] = [];
for (const href of unlisted) {
	const game = await readGame(href);
	if (typeof game === 'string') {
		console.log(`Skipped ${href}: ${game}`);
	} else {
		console.log(`Adding ${game.name} (${game.jam.name}, ${game.month})`);
		const cover = covers.get(href);
		added.push(cover ? { ...game, cover: await saveCover(href, cover) } : game);
	}
}

if (added.length === 0) {
	console.log('No new jam games');
} else {
	// Newest first, like the rest of the list
	added.sort((a, b) => b.month.localeCompare(a.month));
	writeFileSync(
		gamesFile,
		addGames(
			source,
			added.map((game) => gameSource(game))
		)
	);
}

if (summaryFile) {
	const lines = added.map((game) => {
		const placing = game.rank
			? `placed ${game.rank.overall} of ${game.rank.of}`
			: 'results not out yet';
		return `- [${game.name}](${game.href}): ${game.jam.name}, ${placing}`;
	});
	writeFileSync(summaryFile, lines.join('\n'));
}
