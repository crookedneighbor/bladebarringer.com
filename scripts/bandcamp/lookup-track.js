/** Lowercase letters and digits only, so "I missed the bus, man" matches "i missed the bus man" */
function normalize(str) {
	return str
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]/g, '');
}

/**
 * Finds a song on Bandcamp. Returns its page (the buy link) and its track ID
 * (what the embedded player needs), or nothing if Bandcamp doesn't have it.
 */
export async function lookupTrack(artist, songName) {
	const bcRes = await fetch('https://bandcamp.com/api/bcsearch_public_api/1/autocomplete_elastic', {
		headers: {
			accept: '*/*',
			'content-type': 'application/json; charset=UTF-8',
			Referer: 'https://bandcamp.com/'
		},
		body: JSON.stringify({
			search_text: `${artist} ${songName}`,
			// tracks only, so the result has a track ID to embed
			search_filter: 't',
			full_page: false,
			fan_id: null
		}),
		method: 'POST'
	}).then((res) => res.json());

	// The first result is often another song by the same artist, so match the
	// song's name and the artist's
	const result = bcRes.auto.results.find(
		(r) => normalize(r.name) === normalize(songName) && normalize(r.band_name) === normalize(artist)
	);
	if (!result) {
		return;
	}

	return {
		url: result.item_url_path,
		id: result.id
	};
}
