import type { Game } from './games.js';
import type { Contribution, TimelineEntry } from './timeline.js';

/** Everything on the timeline, as the timeline editor saves it */
export type TimelineData = {
	timeline: TimelineEntry[];
	contributions: Contribution[];
	games: Game[];
};

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function checkSpan(problems: string[], where: string, start?: string, end?: string) {
	if (!start || !MONTH.test(start)) problems.push(`${where}: needs a start month`);
	if (end !== undefined) {
		if (!MONTH.test(end)) problems.push(`${where}: its end isn't a month`);
		else if (start && end < start) problems.push(`${where}: ends before it starts`);
	}
}

/**
 * What's wrong with the timeline's data, if anything, before it's saved. Names have to be
 * unique across all of it, as the timeline page keys everything by name.
 */
export function checkTimeline({ timeline, contributions, games }: TimelineData): string[] {
	const problems: string[] = [];
	const names = new Map<string, number>();
	for (const { name } of [...timeline, ...contributions, ...games]) {
		names.set(name.trim(), (names.get(name.trim()) ?? 0) + 1);
	}
	for (const [name, count] of names) {
		if (!name) problems.push('Everything needs a name');
		else if (count > 1) problems.push(`"${name}" is used ${count} times; names have to be unique`);
	}

	for (const entry of timeline) {
		const where = entry.name || 'A card';
		if (entry.roles.length === 0) problems.push(`${where}: needs a role`);
		const titles = new Set<string>();
		for (const role of entry.roles) {
			if (!role.title.trim()) problems.push(`${where}: every role needs a title`);
			else if (titles.has(role.title)) problems.push(`${where}: "${role.title}" is there twice`);
			titles.add(role.title);
			// It can do without, when the whole time there is known
			if (role.start || role.end || !entry.dates) {
				checkSpan(problems, `${where}, ${role.title || 'a role'}`, role.start, role.end);
			}
		}
		if (entry.dates) checkSpan(problems, where, entry.dates.start, entry.dates.end);
		for (const link of entry.links ?? []) {
			if (!link.label.trim() || !link.href.trim()) {
				problems.push(`${where}: every link needs a label and an address`);
			}
		}
	}

	for (const contribution of contributions) {
		const where = contribution.name || 'A contribution';
		if (!contribution.href.trim()) problems.push(`${where}: needs a link`);
		if (!contribution.summary.trim()) problems.push(`${where}: needs a summary`);
		checkSpan(problems, where, contribution.start, contribution.end);
	}

	for (const game of games) {
		const where = game.name || 'A game';
		if (!game.href.trim()) problems.push(`${where}: needs its itch.io link`);
		if (!MONTH.test(game.month)) problems.push(`${where}: needs a month`);
		if (!game.jam.name.trim() || !game.jam.href.trim()) {
			problems.push(`${where}: needs its jam's name and link`);
		}
		if (game.rank && !(game.rank.overall > 0 && game.rank.of >= game.rank.overall)) {
			problems.push(`${where}: its placing needs a place no more than the number of entries`);
		}
		if (game.best && (!game.best.category.trim() || !(game.best.rank > 0))) {
			problems.push(`${where}: its best category needs a name and a place`);
		}
	}

	return problems;
}
