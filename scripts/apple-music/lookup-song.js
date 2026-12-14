/** Lowercase letters and digits only, so "Lord, Make Me A Scorpion" matches "Lord, Make Me a Scorpion" */
function normalize(str) {
	return str
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]/g, '');
}

/**
 * Finds a song's Apple Music page with the iTunes Search API, which needs no key
 * (about 20 requests a minute). Returns nothing if it can't find a match, and the
 * site falls back to an Apple Music search.
 */
export async function lookupAppleMusicLink(artist, songName) {
	// "pretty damn lucky - kitchen demo" is "Pretty Damn Lucky (kitchen demo)" on Apple Music
	const name = songName.replace(/ - .*/, '');
	const params = new URLSearchParams({
		term: `${artist} ${name}`,
		entity: 'song',
		country: 'US',
		limit: '10'
	});
	const { results } = await fetch(`https://itunes.apple.com/search?${params}`).then((res) =>
		res.json()
	);

	const match = results.find(
		(result) =>
			normalize(result.artistName).includes(normalize(artist)) &&
			normalize(result.trackName).startsWith(normalize(name))
	);
	if (!match) {
		return;
	}

	// drop the affiliate tracking param
	const url = new URL(match.trackViewUrl);
	url.searchParams.delete('uo');
	return url.toString();
}
