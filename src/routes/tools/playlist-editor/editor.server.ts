import { error } from '@sveltejs/kit';
import { existsSync } from 'node:fs';
import { svxPath } from '#lib/server/svx-file.js';

/**
 * The editor writes to the files in the repo, so it only runs on the dev
 * server; the site's build never includes it
 */
export function requireDev() {
	if (!import.meta.env.DEV) {
		error(404, 'Not Found');
	}
}

/** The path to a playlist's page, or a 404 for one that doesn't exist */
export function existingSVX(playlistID: string, name?: string) {
	let path: string;
	try {
		path = svxPath(playlistID, name);
	} catch {
		error(404, 'Not Found');
	}
	if (!existsSync(path)) {
		error(404, 'Not Found');
	}
	return path;
}

/** A page's markdown as it's written to the file: after a blank line */
export function pageFromText(text: string) {
	return `\n${text.replace(/\r\n/g, '\n').trim()}`;
}

/** Whether a page still has its placeholder text from the import */
export function isTODO(page: string) {
	return !page.trim() || page.trim() === 'TODO';
}
