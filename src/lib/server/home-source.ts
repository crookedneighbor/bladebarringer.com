/** Writes the home page's words back into their source file, for the home page's editor */
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanHome } from '../home-check.js';
import type { HomeContent } from '../home.js';
import { formatted, literal } from './timeline-source.js';

export const HOME_FILE = 'src/lib/home.ts';

const START = 'export const home: HomeContent = ';

/** The file with these words written into it, formatted. Its types and comments are kept. */
export function homeSource(home: HomeContent, source = readFileSync(HOME_FILE, 'utf8')): string {
	const at = source.indexOf(START);
	const end = source.indexOf('\n};', at);
	if (at === -1 || end === -1) throw new Error(`Couldn't find \`${START.trim()}\``);
	const written = START + literal(cleanHome(home), '');
	return formatted(source.slice(0, at) + written + source.slice(end + '\n}'.length), HOME_FILE);
}

/** Writes it, leaving the file alone if nothing in it changed */
export function saveHome(home: HomeContent) {
	const source = homeSource(home);
	if (readFileSync(HOME_FILE, 'utf8') !== source) writeFileSync(HOME_FILE, source);
}
