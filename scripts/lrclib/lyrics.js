// LRCLIB asks scripts to say what they are
const headers = { 'User-Agent': 'playlist-populate-script' };

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// One request at a time, since LRCLIB turns away a burst of them
let queue = Promise.resolve();

/** A GET to LRCLIB, waiting and trying again when it says to slow down */
function request(path, params) {
	const result = queue.then(async () => {
		for (let attempt = 0; attempt < 4; attempt++) {
			const res = await fetch(`https://lrclib.net/api/${path}?${new URLSearchParams(params)}`, {
				headers
			});
			if (res.status !== 429) {
				return res;
			}
			await wait(2000 * 2 ** attempt);
		}
		throw new Error('LRCLIB kept saying 429');
	});
	queue = result.catch(() => {});
	return result;
}

/** "[01:02.34] words" to { position: 62340, words } */
function parseSyncedLine(line) {
	const match = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
	if (!match) {
		return;
	}
	const [, minutes, seconds, words] = match;
	const position = Math.round((Number(minutes) * 60 + Number(seconds)) * 1000);
	return words ? { position, words } : { spacer: true };
}

/**
 * The best LRCLIB entry for a song: the exact one for its album and length, or
 * else the closest in length of any with the same name and artist (it often
 * lists the single but not the album, or the other way round)
 */
async function findEntry({ name, artist, album, duration }) {
	const seconds = Math.round(duration / 1000);
	const exact = await request('get', {
		track_name: name,
		artist_name: artist,
		album_name: album,
		duration: String(seconds)
	});
	if (exact.ok) {
		return exact.json();
	}

	// LRCLIB rarely lists "(feat. ...)" in the name
	const search = await request('search', {
		track_name: name.replace(/\s*[([]feat\.[^)\]]*[)\]]/i, ''),
		artist_name: artist.split(/ & |, /)[0]
	});
	if (!search.ok) {
		return;
	}
	const entries = (await search.json()).filter(
		(entry) =>
			(entry.syncedLyrics || entry.plainLyrics || entry.instrumental) &&
			Math.abs(entry.duration - seconds) <= 10
	);
	entries.sort((a, b) => Math.abs(a.duration - seconds) - Math.abs(b.duration - seconds));
	return entries[0];
}

/**
 * A song's lyrics from LRCLIB (lrclib.net), a free lyrics database that needs no
 * key. Lines have their times when LRCLIB has
 * them synced; otherwise they're words alone, with a spacer between verses.
 */
export async function getLyrics(track) {
	const entry = await findEntry(track).catch((error) => {
		console.error(`Could not get lyrics for "${track.name}": ${error.message}`);
	});
	if (!entry) {
		console.error(`No lyrics on LRCLIB for "${track.name}" by ${track.artist}`);
		return;
	}
	if (entry.instrumental) {
		return [];
	}

	if (entry.syncedLyrics) {
		return entry.syncedLyrics.split('\n').map(parseSyncedLine).filter(Boolean);
	}
	return entry.plainLyrics
		?.split('\n')
		.map((words) => (words.trim() ? { words: words.trim() } : { spacer: true }));
}
