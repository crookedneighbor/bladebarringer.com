// For editing the timeline on the dev server: the logos and game covers there are to pick from, and saving
import { json } from '@sveltejs/kit';
import { readdirSync } from 'node:fs';
import { saveTimeline } from '#lib/server/timeline-source.js';
import { checkTimeline, type TimelineData } from '#lib/timeline-check.js';
import { requireDev } from '#lib/server/playlist-editor.js';

export const prerender = false;

/** The pictures in one of the folders in `static`, by their paths on the site */
function pictures(folder: string): string[] {
	return readdirSync(`static/${folder}`)
		.filter((file) => !file.startsWith('.'))
		.map((file) => `/${folder}/${file}`);
}

/** The logos and game covers there are to pick from */
export function GET() {
	requireDev();
	return json({ logos: pictures('timeline-logos'), covers: pictures('game-covers') });
}

/** Writes everything on the timeline back into `src/lib/timeline.ts` and `src/lib/games.ts` */
export async function POST({ request }) {
	requireDev();
	let data: TimelineData;
	let problems: string[];
	try {
		data = await request.json();
		problems = checkTimeline(data);
	} catch {
		// Not even the shape of the timeline
		return json({ problems: ['Couldn’t read what was sent'] }, { status: 400 });
	}
	if (problems.length > 0) return json({ problems }, { status: 400 });

	saveTimeline(data);
	return json({ saved: true });
}
