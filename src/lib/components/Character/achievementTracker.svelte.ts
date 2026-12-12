import { ACHIEVEMENTS, STORAGE_KEY, newlyEarned, parseEarned } from './achievements';
import type { Achievement, Happening } from './achievements';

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
	}

	/** Earn whatever a happening earns, and queue a toast for each */
	record(happening: Happening) {
		const fresh = newlyEarned(happening, this.earned);
		if (fresh.length === 0) {
			return;
		}
		this.earned = [...this.earned, ...fresh.map((achievement) => achievement.id)];
		this.toasts = [
			...this.toasts,
			...fresh.map((achievement) => ({
				id: this.#toastCount++,
				achievement,
				character: happening.character
			}))
		];
		try {
			this.#storage?.setItem(STORAGE_KEY, JSON.stringify(this.earned));
		} catch {
			// Not saved, but still earned for this visit
		}
	}

	/** Forget everything earned, here and in the browser's storage, to find them all again */
	clear() {
		this.earned = [];
		this.toasts = [];
		try {
			this.#storage?.removeItem(STORAGE_KEY);
		} catch {
			// Still cleared for this visit
		}
	}

	dismiss(id: number) {
		this.toasts = this.toasts.filter((toast) => toast.id !== id);
	}
}
