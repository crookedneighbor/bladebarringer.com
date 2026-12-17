/** A song's details, for searching music sites for things written about it */
interface Song {
	name: string;
	artist: string;
	album?: string;
	/** The song's Bandcamp page, whose album pages often quote the press */
	buyLink?: string;
}

/** The name without "(feat. …)", which reviews rarely include */
function withoutFeatures(name: string) {
	return name.replace(/\s*[([]feat\.[^)\]]*[)\]]/i, '').trim();
}

/**
 * Links that search music sites for reviews, interviews and features about a
 * song, to find pull quotes for its blurb. They search for the album, since
 * that's what gets reviewed, unless the song is a single (or there's no album).
 */
export function reviewSearches({ name, artist, album, buyLink }: Song) {
	const song = withoutFeatures(name);
	const release = album && withoutFeatures(album) !== song ? withoutFeatures(album) : song;
	const terms = `${artist} ${release}`;
	const query = encodeURIComponent(terms);
	const plus = new URLSearchParams({ q: terms }).toString().slice(2);

	const links = [
		{
			label: 'Google: reviews',
			href: `https://www.google.com/search?q=${encodeURIComponent(`"${artist}" "${release}" review`)}`
		},
		{
			label: 'Google: the song',
			href: `https://www.google.com/search?q=${encodeURIComponent(`"${artist}" "${song}"`)}`
		},
		{ label: 'Pitchfork', href: `https://pitchfork.com/search/?q=${plus}` },
		{ label: 'Stereogum', href: `https://www.stereogum.com/?s=${plus}` },
		{ label: 'Paste', href: `https://www.pastemagazine.com/search?q=${plus}` },
		{ label: 'Consequence', href: `https://consequence.net/?s=${plus}` },
		{ label: 'The Line of Best Fit', href: `https://www.thelineofbestfit.com/search?q=${plus}` },
		{ label: 'NME', href: `https://www.nme.com/?s=${plus}` },
		{ label: 'Bandcamp Daily', href: `https://daily.bandcamp.com/search?q=${plus}` },
		{ label: 'Album of the Year', href: `https://www.albumoftheyear.org/search/?q=${plus}` },
		{ label: 'Metacritic', href: `https://www.metacritic.com/search/${query}/` },
		{ label: 'AllMusic', href: `https://www.allmusic.com/search/all/${query}` }
	];
	if (buyLink) {
		links.push({ label: 'Bandcamp page', href: buyLink });
	}
	return links;
}
