interface LookupResult {
	wrapperType?: string;
	kind?: string;
	trackViewUrl?: string;
}

/**
 * The song's link from the Apple Music result, without the affiliate tracking
 * param, or nothing when the result isn't a song
 */
export function songLink(results: LookupResult[]): string | undefined {
	const song = results.find((result) => result.wrapperType === 'track' && result.kind === 'song');
	if (!song?.trackViewUrl) {
		return;
	}
	const url = new URL(song.trackViewUrl);
	url.searchParams.delete('uo');
	return url.toString();
}

/**
 * Looks a song ID up with the iTunes Lookup API, which needs no key, and
 * returns the song's link on Apple Music, or nothing when that store has no
 * such song
 */
export async function lookupAppleMusicSong(id: string, country: string) {
	const params = new URLSearchParams({ id, country: country.toUpperCase() });
	const res = await fetch(`https://itunes.apple.com/lookup?${params}`);
	if (!res.ok) {
		throw new Error(`iTunes Lookup answered ${res.status}`);
	}
	const { results } = (await res.json()) as { results: LookupResult[] };
	return songLink(results);
}
