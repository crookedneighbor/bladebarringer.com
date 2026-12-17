/** What a Bandcamp page is, from its HTML */
export type BandcampPage = { kind: 'track'; id: number } | { kind: 'album' } | { kind: 'other' };

/**
 * Whether the HTML is a Bandcamp song page, and its track ID for the embedded
 * player. Bandcamp marks every song and album page with a bc-page-properties
 * meta tag; custom domains (like music.jaytholen.net) have it too.
 */
export function parseBandcampPage(html: string): BandcampPage {
	const match = html.match(/<meta\s+name="bc-page-properties"\s+content="([^"]+)"/);
	if (!match) {
		return { kind: 'other' };
	}
	let properties: { item_type?: string; item_id?: number };
	try {
		properties = JSON.parse(match[1].replaceAll('&quot;', '"'));
	} catch {
		return { kind: 'other' };
	}
	if (properties.item_type === 't' && typeof properties.item_id === 'number') {
		return { kind: 'track', id: properties.item_id };
	}
	if (properties.item_type === 'a') {
		return { kind: 'album' };
	}
	return { kind: 'other' };
}

/** Fetches a buy link and reads what kind of page it is */
export async function fetchBandcampPage(url: string): Promise<BandcampPage> {
	const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
	if (!res.ok) {
		throw new Error(`${url} answered ${res.status}`);
	}
	return parseBandcampPage(await res.text());
}
