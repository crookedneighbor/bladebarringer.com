import { fail } from '@sveltejs/kit';
import { readdirSync } from 'node:fs';
import { games } from '#lib/games.js';
import { saveTimeline } from '#lib/server/timeline-source.js';
import { checkTimeline, type TimelineData } from '#lib/timeline-check.js';
import { contributions, timeline } from '#lib/timeline.js';
import { requireDev } from '../playlist-editor/editor.server.js';

export const prerender = false;

export function load() {
	requireDev();
	return {
		og: { title: 'Editing the timeline', description: '', image: '' },
		timeline: { timeline, contributions, games } satisfies TimelineData,
		/** The logos there are to pick from */
		logos: readdirSync('static/timeline-logos')
			.filter((file) => !file.startsWith('.'))
			.map((file) => `/timeline-logos/${file}`)
	};
}

export const actions = {
	/** Writes everything on the timeline back into `src/lib/timeline.ts` and `src/lib/games.ts` */
	async save({ request }) {
		requireDev();
		const form = await request.formData();
		let data: TimelineData;
		try {
			data = JSON.parse(String(form.get('timeline')));
		} catch {
			return fail(400, { problems: ["Couldn't read what was sent"] });
		}

		const problems = checkTimeline(data);
		if (problems.length > 0) return fail(400, { problems });

		saveTimeline(data);
		return { saved: true };
	}
};
