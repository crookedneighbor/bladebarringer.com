/**
 * Writes the timeline's lists back into their source files, for the timeline editor. Only the
 * lists are replaced; everything else in the files, like the types and comments, is kept.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import type { Game } from '../games.js';
import type { TimelineData } from '../timeline-check.js';
import type { Contribution, TimelineEntry } from '../timeline.js';
import { gameSource } from './itch.js';

export const TIMELINE_FILE = 'src/lib/timeline.ts';
export const GAMES_FILE = 'src/lib/games.ts';

const LISTS = {
	timeline: 'export const timeline: TimelineEntry[] = [\n',
	contributions: 'export const contributions: Contribution[] = [\n',
	games: 'export const games: Game[] = [\n'
};

/**
 * A value as TypeScript: keys unquoted and strings quoted as JSON, which prettier tidies up.
 * Only the outermost object is spread over lines; the rest is written on one line, for
 * prettier to wrap where it's too long, since it keeps any object that's already spread out.
 */
export function literal(value: unknown, indent?: string): string {
	if (Array.isArray(value)) return `[${value.map((item) => literal(item)).join(', ')}]`;
	if (value && typeof value === 'object') {
		const fields = Object.entries(value)
			.filter(([, item]) => item !== undefined)
			.map(([key, item]) => {
				const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
				return `${name}: ${literal(item)}`;
			});
		if (indent === undefined) return `{ ${fields.join(', ')} }`;
		return `{\n${fields.map((field) => `${indent}\t${field}`).join(',\n')}\n${indent}}`;
	}
	return JSON.stringify(value);
}

/** Leaves out what's blank, so an unfilled field isn't written as `''` */
function blankless<T extends object>(value: T): T {
	return Object.fromEntries(
		Object.entries(value).filter(([, item]) => item !== '' && item !== undefined && item !== false)
	) as T;
}

/** A card in its usual order of fields */
export function entrySource(entry: TimelineEntry): string {
	const tidy: TimelineEntry = blankless({
		kind: entry.kind,
		name: entry.name.trim(),
		href: entry.href?.trim(),
		logo: entry.logo?.trim(),
		location: entry.location?.trim(),
		roles: entry.roles.map((role) => blankless({ ...role, title: role.title.trim() })),
		dates: entry.dates && blankless(entry.dates),
		milestone: entry.milestone,
		summary: entry.summary?.trim(),
		links: entry.links?.length ? entry.links : undefined
	});
	return `\t${literal(tidy, '\t')},\n`;
}

export function contributionSource(contribution: Contribution): string {
	const tidy: Contribution = blankless({
		name: contribution.name.trim(),
		href: contribution.href.trim(),
		start: contribution.start,
		end: contribution.end,
		summary: contribution.summary.trim()
	});
	return `\t${literal(tidy, '\t')},\n`;
}

/** The source with the list that starts with `start` holding these items instead */
export function replaceList(source: string, start: string, items: string[]): string {
	const at = source.indexOf(start);
	if (at === -1) throw new Error(`Couldn't find \`${start.trim()}\``);
	const from = at + start.length;
	const to = source.indexOf('\n];', from - 1);
	if (to === -1) throw new Error(`Couldn't find the end of \`${start.trim()}\``);
	return source.slice(0, from) + items.join('') + source.slice(to + 1);
}

/**
 * Formatted by the prettier command, the same as `npm run format`. Its Node API won't load in
 * the tests, which resolve packages for the browser.
 */
export function formatted(source: string, path: string): string {
	return execFileSync('node_modules/.bin/prettier', ['--stdin-filepath', path], {
		input: source,
		encoding: 'utf8'
	});
}

/** The files with these lists written into them, formatted, by path */
export function timelineSources(
	data: TimelineData,
	read: (path: string) => string = (path) => readFileSync(path, 'utf8')
): Record<string, string> {
	let timeline = read(TIMELINE_FILE);
	timeline = replaceList(timeline, LISTS.timeline, data.timeline.map(entrySource));
	timeline = replaceList(timeline, LISTS.contributions, data.contributions.map(contributionSource));
	const games = replaceList(
		read(GAMES_FILE),
		LISTS.games,
		data.games.map((game: Game) => gameSource(game, { review: false }))
	);
	return {
		[TIMELINE_FILE]: formatted(timeline, TIMELINE_FILE),
		[GAMES_FILE]: formatted(games, GAMES_FILE)
	};
}

/** Writes the lists into their files, leaving a file alone if nothing in it changed */
export function saveTimeline(data: TimelineData) {
	for (const [path, source] of Object.entries(timelineSources(data))) {
		if (readFileSync(path, 'utf8') !== source) writeFileSync(path, source);
	}
}
