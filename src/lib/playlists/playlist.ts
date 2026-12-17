/** A line of a song's lyrics, from its page's frontmatter */
export interface LyricLine {
	position?: number;
	words?: string;
	/** A gap between verses */
	spacer?: boolean;
	/** One of the lines worth quoting */
	share?: boolean;
}

/** A song on a playlist, from the frontmatter of its page */
export interface Track {
	id: string;
	permalink: string;
	number: number;
	name: string;
	artist: string;
	/** Without " - Single" or " - EP"; older playlists don't have it */
	album?: string;
	img: string;
	/** In milliseconds */
	duration: number;
	explicit: boolean;
	yearReleased: number;
	buyLink?: string;
	/** For Bandcamp's embedded player, when the song is on Bandcamp */
	bandcampID?: number;
	/** When the iTunes Search API found the song */
	appleMusicLink?: string;
	artistWebsite?: string;
	lines: LyricLine[];
}

/**
 * Bandcamp's slim player for one song (a 42px bar), without its artwork, since
 * the page shows it. Bandcamp only offers a white or dark grey background, so
 * it's dark grey, with links in the site's mint.
 */
export function bandcampEmbedURL(bandcampID: number) {
	return `https://bandcamp.com/EmbeddedPlayer/track=${bandcampID}/size=small/bgcol=333333/linkcol=98d8b1/artwork=none/transparent=true/`;
}

function searchTerm(track: Pick<Track, 'name' | 'artist'>) {
	return encodeURIComponent(`${track.artist} ${track.name}`);
}

/** The song on Apple Music, or a search for it when we don't know where it is */
export function appleMusicURL(track: Pick<Track, 'name' | 'artist' | 'appleMusicLink'>) {
	return track.appleMusicLink || `https://music.apple.com/us/search?term=${searchTerm(track)}`;
}

/** What an Apple Music link points to: a song (with its ID and store's country), an album, or neither */
export type AppleMusicLink =
	{ kind: 'song'; id: string; country: string } | { kind: 'album' } | { kind: 'other' };

/**
 * Reads the song ID from an Apple Music link. A song is either a track on an
 * album page (.../album/patterns/1876636225?i=1876636226, what Share → Copy
 * Link gives) or its own page (.../song/patterns/1876636226). Old iTunes
 * links (itunes.apple.com/us/album/name/id123?i=456) work too.
 */
export function parseAppleMusicLink(link: string): AppleMusicLink {
	let url: URL;
	try {
		url = new URL(link.trim());
	} catch {
		return { kind: 'other' };
	}
	if (!/(^|\.)(music|itunes)\.apple\.com$/.test(url.hostname)) {
		return { kind: 'other' };
	}

	const parts = url.pathname.split('/').filter(Boolean);
	// The store's country comes first, except on some old links
	const country = /^[a-z]{2}$/.test(parts[0] ?? '') ? parts.shift()! : 'us';

	const track = url.searchParams.get('i');
	if (track && /^\d+$/.test(track)) {
		return { kind: 'song', id: track, country };
	}
	const id = parts.at(-1)?.replace(/^id/, '') ?? '';
	if (parts[0] === 'song' && /^\d+$/.test(id)) {
		return { kind: 'song', id, country };
	}
	if (parts[0] === 'album') {
		return { kind: 'album' };
	}
	return { kind: 'other' };
}

/** YouTube Music has no API to look songs up without a key, so this searches for it */
export function youTubeMusicURL(track: Pick<Track, 'name' | 'artist'>) {
	return `https://music.youtube.com/search?q=${searchTerm(track)}`;
}

/** "2024 - Patterns in Repeat" is the year "2024" over the title "Patterns in Repeat"; a name without a year is all title */
export function playlistTitle(name: string) {
	const [year, ...rest] = name.split(' - ');
	if (rest.length === 0) {
		return { year: '', title: name };
	}
	return { year, title: rest.join(' - ') };
}

/** "3:14" */
export function formatTrackTime(ms: number) {
	const seconds = Math.round(ms / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "1 hr 44 min", or "52 min" for under an hour */
export function formatPlaylistTime(ms: number) {
	const minutes = Math.round(ms / 60000);
	const hours = Math.floor(minutes / 60);
	if (hours === 0) {
		return `${minutes} min`;
	}
	return `${hours} hr ${minutes % 60} min`;
}

/**
 * The lines worth quoting, in verses: each run of shared lines, broken
 * wherever there's a gap or a line that isn't shared
 */
export function sharedVerses(lines: LyricLine[]) {
	const verses: string[][] = [];
	let verse: string[] = [];

	for (const line of lines) {
		if (line.words && line.share) {
			verse.push(line.words);
		} else if (verse.length > 0) {
			verses.push(verse);
			verse = [];
		}
	}
	if (verse.length > 0) {
		verses.push(verse);
	}

	return verses;
}

/**
 * Which way a move from one song's page to another goes through the playlist:
 * forward to a later song, back to an earlier one. Nothing when either page
 * isn't a song on it.
 */
export function trackDirection(
	tracks: Pick<Track, 'id' | 'number'>[],
	fromID: string | undefined,
	toID: string | undefined
): 'forward' | 'back' | undefined {
	const from = tracks.find((track) => track.id === fromID);
	const to = tracks.find((track) => track.id === toID);
	if (!from || !to || from === to) {
		return;
	}
	return to.number > from.number ? 'forward' : 'back';
}

/**
 * Lyrics ready to save from the playlist editor: no verse break at the start or
 * end or doubled up, and a break shared only when the lines on both sides of it
 * are, so the share image keeps the gap between two shared verses
 */
export function tidyLines(lines: LyricLine[]): LyricLine[] {
	const kept = lines.filter((line, index) => {
		if (!line.spacer) {
			return true;
		}
		const previous = lines[index - 1];
		return index > 0 && index < lines.length - 1 && !previous.spacer;
	});
	if (kept.at(-1)?.spacer) {
		kept.pop();
	}

	return kept.map((line, index) => {
		const { share, ...rest } = line;
		const shared = line.spacer
			? Boolean(kept[index - 1]?.share && kept[index + 1]?.share)
			: Boolean(share);
		return shared ? { ...rest, share: true } : rest;
	});
}

/** Lyrics pasted in as text: a line each, with a verse break at each blank line */
export function linesFromText(text: string): LyricLine[] {
	const lines: LyricLine[] = text
		.split('\n')
		.map((words) => words.trim())
		.map((words) => (words ? { words } : { spacer: true }));
	return tidyLines(lines);
}

/**
 * A pull quote as the blurbs write it: the quote as a blockquote, then who said
 * it, linked to where they said it
 */
export function pullQuote({
	quote,
	source,
	link
}: {
	quote: string;
	source: string;
	link?: string;
}) {
	const body = quote
		.trim()
		.split('\n')
		.map((line) => (line.trim() ? `> ${line.trim()}` : '>'))
		.join('\n');
	const credit = link ? `[${source.trim()}](${link.trim()})` : source.trim();
	return credit ? `${body}\n>\n> ~ ${credit}` : body;
}
