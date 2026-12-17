import { toMonth } from '#lib/timeline.js';

export function load() {
	return {
		// The top of the timeline. Worked out once when the page is built, so the page and the
		// browser agree on it.
		now: toMonth(new Date()),
		og: {
			title: 'Timeline | BladeBarringer.com',
			image: '/og-shares/default-share.png',
			description: 'Where I’ve worked, and the open source I’ve made along the way'
		}
	};
}
