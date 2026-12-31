import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compile } from 'mdsvex';

/**
 * Reading and writing the playlist pages' .svx files: YAML frontmatter, then
 * the page's markdown. Shared by the import script and the playlist editor, so
 * both write the same format.
 */

/** Where a playlist's pages live; ids and slugs are checked, since they come from URLs */
export function svxPath(/** @type {string} */ playlistID, /** @type {string} */ name = 'index') {
	if (!/^[a-z0-9-]+$/.test(playlistID) || !/^[a-z0-9-]+$/.test(name)) {
		throw new Error(`Not a playlist page: ${playlistID}/${name}`);
	}
	return resolve('src', 'lib', 'playlist-data', 'page-blurbs', playlistID, `${name}.svx`);
}

/**
 * The frontmatter as data, and the markdown after it as written (including the
 * blank line that starts it)
 * @param {string} path
 * @returns {Promise<{ metadata: Record<string, any>, page: string }>}
 */
export async function readSVX(path) {
	const contents = readFileSync(path, 'utf-8');
	const match = contents.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
	const compiled = /** @type {{ metadata?: Record<string, any> } | undefined} */ (
		await compile(contents)
	);

	return {
		metadata: compiled?.metadata ?? {},
		page: match ? match[1] : `\n${contents}`
	};
}

/**
 * A string as YAML: bare when that reads back the same, quoted when it has
 * something YAML would take another way (a ": ", a " #", a leading symbol, or
 * words like true and null)
 * @param {string} str
 */
function formatString(str) {
	// blank, like the first song's previousLink (it reads back as null)
	if (str === '') {
		return '';
	}
	const ambiguous =
		/: |\s#|^[\s\-?:,[\]{}#&*!|>'"%@`]|\s$|\n/.test(str) ||
		/^(true|false|null|yes|no|on|off|~|[-+]?[\d.]+(e[-+]?\d+)?)$/i.test(str);
	return ambiguous ? JSON.stringify(str) : str;
}

/**
 * An object on one line
 * @param {object} obj
 */
function formatObject(obj) {
	return `{ ${Object.entries(obj)
		.map(([key, val]) => `${key}: ${JSON.stringify(val)}`)
		.join(', ')} }`;
}

/**
 * A frontmatter value. Arrays (the lyrics) are written one object to a line, so
 * they're easy to read and edit by hand.
 * @param {unknown} val
 */
function formatValue(val) {
	if (Array.isArray(val)) {
		const values = val.map((v) => ` ${formatObject(v)}`).join(',\n  ');
		return `[
  ${values}
]`;
	}
	if (typeof val === 'string') {
		return formatString(val);
	}
	// a blank value, like the first song's previousLink, reads back as null
	if (val === null) {
		return '';
	}
	// settings, like a generated cover's
	if (typeof val === 'object') {
		return formatObject(val);
	}
	return String(val);
}

/**
 * Writes a page: its frontmatter in the order given (leaving out anything
 * undefined), then its markdown
 * @param {string} path
 * @param {string} page
 * @param {Record<string, unknown>} metadata
 */
export function writeSVX(path, page, metadata) {
	const frontmatter = Object.entries(metadata)
		.filter(([, value]) => value !== undefined)
		.map(([key, value]) => `${key}: ${formatValue(value)}`)
		.join('\n');
	writeFileSync(path, `---\n${frontmatter}\n---\n${page}`, 'utf-8');
}
