import {
	ACHIEVEMENTS,
	STORAGE_KEY,
	TALLY_KEY,
	hasPlayerAchievement,
	isComplete,
	parseEarned,
	parseTallies,
	progress
} from './achievements';
import type { Achievement, Happening, Tallies } from './achievements';

/** An achievement to announce, over the head of `character`: who it was about */
export type Toast = { id: number; achievement: Achievement; character: string };

/** The browser's storage, if it can be used: it can be turned off, or full */
function browserStorage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

/**
 * What's been earned, kept in the browser so it lasts between visits, and
 * the toasts still to show for what's just been earned
 */
export class AchievementTracker {
	earned = $state<string[]>([]);
	toasts = $state<Toast[]>([]);
	readonly total = ACHIEVEMENTS.length;
	#storage: Storage | null;
	#toastCount = 0;
	/** Progress toward achievements that take more than once; not shown, so not $state */
	#tallies: Tallies = {};

	constructor(storage: Storage | null = browserStorage()) {
		this.#storage = storage;
	}

	/** Read what was earned on earlier visits; only in the browser, after the page has loaded */
	load() {
		try {
			this.earned = [...parseEarned(this.#storage?.getItem(STORAGE_KEY) ?? null)];
		} catch {
			this.earned = [];
		}
		try {
			this.#tallies = parseTallies(this.#storage?.getItem(TALLY_KEY) ?? null);
		} catch {
			this.#tallies = {};
		}
	}

	/** Count a happening toward what it's for, earn whatever it earns, and queue a toast for each */
	record(happening: Happening) {
		const before = this.#tallies;
		const counted = progress(happening, this.earned, before);
		const { tallies } = counted;
		let fresh = counted.earned;
		// Finding the last of the others finds the one for finding them all
		const found = [...this.earned, ...fresh.map((achievement) => achievement.id)];
		if (fresh.length > 0 && isComplete(found)) {
			const last = { what: 'complete', character: happening.character, byPlayer: true } as const;
			fresh = [...fresh, ...progress(last, found, tallies).earned];
		}
		this.#tallies = tallies;
		if (Object.keys(before).length > 0 || Object.keys(tallies).length > 0) {
			this.#save(TALLY_KEY, JSON.stringify(tallies));
		}
		if (fresh.length === 0) {
			return;
		}
		const wasRevealed = hasPlayerAchievement(this.earned);
		this.earned = [...this.earned, ...fresh.map((achievement) => achievement.id)];
		const revealed = hasPlayerAchievement(this.earned);
		// What characters earn before the book turns up is kept quiet, then
		// announced after the player's first, once there's a book to find it in
		let announce: Achievement[] = [];
		if (wasRevealed) {
			announce = fresh;
		} else if (revealed) {
			const player = fresh.filter((achievement) => achievement.by === 'player');
			const waiting = ACHIEVEMENTS.filter(
				(achievement) => achievement.by !== 'player' && this.earned.includes(achievement.id)
			);
			announce = [...player, ...waiting];
		}
		this.toasts = [
			...this.toasts,
			...announce.map((achievement) => ({
				id: this.#toastCount++,
				achievement,
				character: fresh.includes(achievement)
					? happening.character
					: (achievement.character ?? happening.character)
			}))
		];
		this.#save(STORAGE_KEY, JSON.stringify(this.earned));
	}

	#save(key: string, value: string) {
		try {
			this.#storage?.setItem(key, value);
		} catch {
			// Not saved, but still counted for this visit
		}
	}

	/** Forget everything earned, here and in the browser's storage, to find them all again */
	clear() {
		this.earned = [];
		this.toasts = [];
		this.#tallies = {};
		try {
			this.#storage?.removeItem(STORAGE_KEY);
			this.#storage?.removeItem(TALLY_KEY);
		} catch {
			// Still cleared for this visit
		}
	}

	dismiss(id: number) {
		this.toasts = this.toasts.filter((toast) => toast.id !== id);
	}
}
