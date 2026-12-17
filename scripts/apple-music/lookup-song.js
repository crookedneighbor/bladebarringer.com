/** Lowercase letters and digits only, so "Lord, Make Me A Scorpion" matches "Lord, Make Me a Scorpion" */
function normalize(str) {
	return str
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]/g, '');
}

/**
 * Finds a song on Apple Music with the iTunes Search API, which needs no key
 * (about 20 requests a minute), and returns the search result: its link,
 * artwork, explicitness and so on. When there's an album, a match on it wins,
 * so the single and the album version of a song don't get mixed up.
 */
export async function lookupAppleMusicSong(artist, songName, album) {
	// "pretty damn lucky - kitchen demo" is "Pretty Damn Lucky (kitchen demo)" on Apple Music
	const name = songName.replace(/ - .*/, '');
	const params = new URLSearchParams({
		term: `${artist} ${name}`,
		entity: 'song',
		country: 'US',
		limit: '10'
	});
	const res = await fetch(`https://itunes.apple.com/search?${params}`);
	if (!res.ok) {
		throw new Error(`iTunes Search said ${res.status}`);
	}
	const { results } = await res.json();

	const matches = results.filter(
		(result) =>
			normalize(result.artistName).includes(normalize(artist)) &&
			normalize(result.trackName).startsWith(normalize(name))
	);
	// "Gagarin (Psychemagik Remix)" starts with "Gagarin" and can be on the same album,
	// so the exact title wins over a longer one
	const onAlbum = (result) => album && normalize(result.collectionName) === normalize(album);
	const exactName = (result) => normalize(result.trackName) === normalize(name);
	return (
		matches.find((result) => onAlbum(result) && exactName(result)) ??
		matches.find(onAlbum) ??
		matches.find(exactName) ??
		matches[0]
	);
}

/** The song's page on Apple Music, without the affiliate tracking param */
export function appleMusicLink(match) {
	const url = new URL(match.trackViewUrl);
	url.searchParams.delete('uo');
	return url.toString();
}
