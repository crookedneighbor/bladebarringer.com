import { reviewSearches } from './review-searches.js';

function hrefs(...args: Parameters<typeof reviewSearches>) {
	return Object.fromEntries(reviewSearches(...args).map((link) => [link.label, link.href]));
}

describe('reviewSearches', () => {
	it('searches for the artist and album', () => {
		const links = hrefs({ name: 'Bath County', artist: 'Wednesday', album: 'Rat Saw God' });
		expect(links['Pitchfork']).toBe('https://pitchfork.com/search/?q=Wednesday+Rat+Saw+God');
		expect(links['Metacritic']).toBe(
			'https://www.metacritic.com/search/Wednesday%20Rat%20Saw%20God/'
		);
		expect(links['Google: reviews']).toBe(
			'https://www.google.com/search?q=%22Wednesday%22%20%22Rat%20Saw%20God%22%20review'
		);
	});

	it('still searches for the song itself on Google', () => {
		expect(
			hrefs({ name: 'Bath County', artist: 'Wednesday', album: 'Rat Saw God' })['Google: the song']
		).toBe('https://www.google.com/search?q=%22Wednesday%22%20%22Bath%20County%22');
	});

	it('searches for the song when it is a single, or there is no album', () => {
		expect(hrefs({ name: 'My Fun', artist: 'Suki Waterhouse', album: 'My Fun' })['Stereogum']).toBe(
			'https://www.stereogum.com/?s=Suki+Waterhouse+My+Fun'
		);
		expect(hrefs({ name: 'Barley', artist: 'Water From Your Eyes' })['Stereogum']).toBe(
			'https://www.stereogum.com/?s=Water+From+Your+Eyes+Barley'
		);
	});

	it('leaves featured artists out of the search', () => {
		const links = hrefs({
			name: 'Theme (feat. Jarrett Gilgore, Kafari & Bobbie Johnston)',
			artist: 'Abderraouf B Grissa & Dan Drohan',
			album: 'Theme (feat. Jarrett Gilgore, Kafari & Bobbie Johnston)'
		});
		expect(links['Paste']).toBe(
			'https://www.pastemagazine.com/search?q=Abderraouf+B+Grissa+%26+Dan+Drohan+Theme'
		);
	});

	it('links the Bandcamp page when there is one', () => {
		const buyLink = 'https://wednesdayband.bandcamp.com/track/bath-county';
		expect(hrefs({ name: 'Bath County', artist: 'Wednesday', buyLink })['Bandcamp page']).toBe(
			buyLink
		);
		expect(hrefs({ name: 'Bath County', artist: 'Wednesday' })['Bandcamp page']).toBeUndefined();
	});
});
