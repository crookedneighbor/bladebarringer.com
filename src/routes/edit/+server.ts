// For editing the home page on the dev server: saving it
import { json } from '@sveltejs/kit';
import { checkHome } from '#lib/home-check.js';
import type { HomeContent } from '#lib/home.js';
import { saveHome } from '#lib/server/home-source.js';
import { requireDev } from '#lib/server/playlist-editor.js';

export const prerender = false;

/** Writes the home page's words back into `src/lib/home.ts` */
export async function POST({ request }) {
	requireDev();
	let home: HomeContent;
	let problems: string[];
	try {
		home = await request.json();
		problems = checkHome(home);
	} catch {
		// Not even the shape of the home page's words
		return json({ problems: ['Couldn’t read what was sent'] }, { status: 400 });
	}
	if (problems.length > 0) return json({ problems }, { status: 400 });

	saveHome(home);
	return json({ saved: true });
}
