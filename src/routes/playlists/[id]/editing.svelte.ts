// Editing a playlist and its songs right on their pages, on the dev server. The editor's
// panels keep what's being typed here, and the pages show it as it's typed.

import type { CoverSettings } from '#lib/playlists/cover.js';
import type { LyricLine } from '#lib/playlists/playlist.js';
import type { PlaylistForEditing } from '#lib/server/playlist-editor.js';

/** How far along a song is, for marking it in the playlist's list of songs */
export type SongStatus = PlaylistForEditing['tracks'][number];

/** What can be edited about a playlist */
export type PlaylistDraft = {
	name: string;
	description: string;
	intro: string;
	/** The generated cover's settings, or null when its cover isn't generated */
	cover: CoverSettings | null;
};

/** What can be edited about a song */
export type SongDraft = {
	blurb: string;
	lines: LyricLine[];
	artistWebsite: string;
	buyLink: string;
	appleMusicLink: string;
	explicit: boolean;
};

/** Remembers, across reloads in the same tab, that the playlists were being edited */
const STORAGE_KEY = 'playlist-editing';

class PlaylistEditing {
	/** Whether the playlists are being edited */
	on = $state(false);
	/** Renders the Markdown in blurbs and intros as they're typed. Loaded only for editing. */
	markdown = $state.raw<(text: string) => string>();
	/** The open playlist's page, as it's being edited */
	playlist = $state<{
		id: string;
		draft: PlaylistDraft;
		songs: SongStatus[];
		/** The cover to show on the page: a picture of the generated one, or its original image */
		art?: string;
	}>();
	/** The open song's page, as it's being edited */
	song = $state<{ playlist: string; slug: string; draft: SongDraft }>();

	/** Whether the playlists were being edited before this tab reloaded */
	get remembered() {
		return sessionStorage.getItem(STORAGE_KEY) === 'on';
	}

	async start() {
		this.on = true;
		sessionStorage.setItem(STORAGE_KEY, 'on');
		if (import.meta.env.DEV && !this.markdown) {
			const { markdownPreview } = await import('#lib/playlists/markdown-preview.js');
			this.markdown = markdownPreview;
		}
	}

	stop() {
		this.on = false;
		this.playlist = undefined;
		this.song = undefined;
		sessionStorage.removeItem(STORAGE_KEY);
	}

	/** The playlist's draft, while it's open in the editor */
	playlistDraft(id: string) {
		return this.on && this.playlist?.id === id ? this.playlist.draft : undefined;
	}

	/** The playlist's cover as it's being edited, while it's open in the editor */
	playlistArt(id: string) {
		return this.on && this.playlist?.id === id ? this.playlist.art : undefined;
	}

	/** How far along each of the playlist's songs is, by slug, while it's open in the editor */
	songStatuses(id: string): Record<string, SongStatus> | undefined {
		if (!this.on || this.playlist?.id !== id) return undefined;
		return Object.fromEntries(this.playlist.songs.map((song) => [song.slug, song]));
	}

	/** The song's draft, while it's open in the editor */
	songDraft(playlist: string, slug: string) {
		const song = this.song;
		return this.on && song?.playlist === playlist && song.slug === slug ? song.draft : undefined;
	}
}

export const editing = new PlaylistEditing();
