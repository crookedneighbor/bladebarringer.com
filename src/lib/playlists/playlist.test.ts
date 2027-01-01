import {
	appleMusicURL,
	bandcampEmbedURL,
	formatPlaylistTime,
	formatTrackTime,
	isTODO,
	lyricsText,
	parseAppleMusicLink,
	pullQuote,
	splitTrackName,
	trackDirection,
	youTubeMusicURL
} from './playlist';

describe('bandcampEmbedURL', () => {
	it('embeds the track in the slim player, with mint links', () => {
		const url = bandcampEmbedURL(1862503545);

		expect(url).toContain('track=1862503545/');
		expect(url).toContain('size=small/');
		expect(url).toContain('linkcol=98d8b1/');
	});
});

describe('appleMusicURL', () => {
	it('uses the link to the song when there is one', () => {
		expect(
			appleMusicURL({
				name: 'Albatross',
				artist: 'English Teacher',
				appleMusicLink: 'https://music.apple.com/us/album/albatross/1731134627?i=1731134631'
			})
		).toBe('https://music.apple.com/us/album/albatross/1731134627?i=1731134631');
	});

	it('searches for the song otherwise', () => {
		expect(appleMusicURL({ name: 'Barley', artist: 'Water From Your Eyes' })).toBe(
			'https://music.apple.com/us/search?term=Water%20From%20Your%20Eyes%20Barley'
		);
	});
});

describe('youTubeMusicURL', () => {
	it('searches for the song', () => {
		expect(youTubeMusicURL({ name: 'Light On', artist: 'Dehd' })).toBe(
			'https://music.youtube.com/search?q=Dehd%20Light%20On'
		);
	});
});

describe('splitTrackName', () => {
	it('takes off who is featured and remasters', () => {
		expect(splitTrackName('Theme (feat. Jarrett Gilgore, Kafari & Bobbie Johnston)')).toEqual({
			title: 'Theme',
			detail: '(feat. Jarrett Gilgore, Kafari & Bobbie Johnston)'
		});
		expect(splitTrackName('Wraith Pinned to the Mist (Remastered 2025)')).toEqual({
			title: 'Wraith Pinned to the Mist',
			detail: '(Remastered 2025)'
		});
	});

	it('keeps other names whole, brackets and all', () => {
		const name = '..THUS IS WHY ( I DON’T SPRING 4 LOVE )';
		expect(splitTrackName(name)).toEqual({ title: name, detail: '' });
	});
});

describe('formatTrackTime', () => {
	it('shows minutes and padded seconds', () => {
		expect(formatTrackTime(194456)).toBe('3:14');
		expect(formatTrackTime(135026)).toBe('2:15');
		expect(formatTrackTime(65000)).toBe('1:05');
	});
});

describe('formatPlaylistTime', () => {
	it('shows hours and minutes', () => {
		expect(formatPlaylistTime(104.5 * 60000)).toBe('1 hr 45 min');
		expect(formatPlaylistTime(104.4 * 60000)).toBe('1 hr 44 min');
	});

	it('leaves out the hours under an hour', () => {
		expect(formatPlaylistTime(52 * 60000)).toBe('52 min');
	});
});

describe('trackDirection', () => {
	const tracks = [
		{ id: 'barley', number: 1 },
		{ id: 'borrow-trouble', number: 2 },
		{ id: 'bath-county', number: 3 }
	];

	it('goes forward to a later song', () => {
		expect(trackDirection(tracks, 'barley', 'borrow-trouble')).toBe('forward');
		expect(trackDirection(tracks, 'barley', 'bath-county')).toBe('forward');
	});

	it('goes back to an earlier song', () => {
		expect(trackDirection(tracks, 'bath-county', 'barley')).toBe('back');
	});

	it('goes nowhere to or from a page that is not a song', () => {
		expect(trackDirection(tracks, undefined, 'barley')).toBeUndefined();
		expect(trackDirection(tracks, 'barley', undefined)).toBeUndefined();
		expect(trackDirection(tracks, 'barley', 'not-a-song')).toBeUndefined();
	});

	it('goes nowhere when staying on the same song', () => {
		expect(trackDirection(tracks, 'barley', 'barley')).toBeUndefined();
	});
});

describe('lyricsText', () => {
	it('has a line for each, with a blank line between verses', () => {
		const lines = [{ position: 1, words: 'one' }, { words: 'two' }, { spacer: true }];
		expect(lyricsText([...lines, { words: 'three' }])).toBe('one\ntwo\n\nthree');
	});

	it('is empty for a song without any', () => {
		expect(lyricsText([])).toBe('');
	});
});

describe('isTODO', () => {
	it('is for a page with nothing written, or the placeholder from the import', () => {
		expect(isTODO('')).toBe(true);
		expect(isTODO('\n\n')).toBe(true);
		expect(isTODO('\nTODO\n')).toBe(true);
	});

	it('is not for a page with something written, even about a TODO', () => {
		expect(isTODO("\nConfession: I'm a hat guy.")).toBe(false);
		expect(isTODO('My TODO list song')).toBe(false);
	});
});

describe('pullQuote', () => {
	it('quotes each paragraph, then credits the source with a link', () => {
		expect(
			pullQuote({ quote: 'First.\n\nSecond.', source: 'Pitchfork', link: 'https://p.com/x' })
		).toBe('> First.\n>\n> Second.\n>\n> ~ [Pitchfork](https://p.com/x)');
	});

	it('credits the source without a link, or leaves the credit out', () => {
		expect(pullQuote({ quote: 'Hi', source: 'A friend' })).toBe('> Hi\n>\n> ~ A friend');
		expect(pullQuote({ quote: 'Hi', source: '' })).toBe('> Hi');
	});
});

describe('parseAppleMusicLink', () => {
	it('reads the song ID from a song on an album page, what Share → Copy Link gives', () => {
		expect(
			parseAppleMusicLink('https://music.apple.com/us/album/patterns/1876636225?i=1876636226')
		).toEqual({ kind: 'song', id: '1876636226', country: 'us' });
	});

	it("reads the ID and country from a song's own page", () => {
		expect(parseAppleMusicLink('https://music.apple.com/gb/song/patterns/1876636226')).toEqual({
			kind: 'song',
			id: '1876636226',
			country: 'gb'
		});
	});

	it('reads old iTunes links', () => {
		expect(
			parseAppleMusicLink('https://itunes.apple.com/album/patterns/id1876636225?i=1876636226&uo=4')
		).toEqual({ kind: 'song', id: '1876636226', country: 'us' });
	});

	it('knows an album, which is no one song', () => {
		expect(parseAppleMusicLink('https://music.apple.com/us/album/patterns/1876636225')).toEqual({
			kind: 'album'
		});
	});

	it('knows a link that is not Apple Music', () => {
		expect(parseAppleMusicLink('https://lauramarling.bandcamp.com/track/patterns')).toEqual({
			kind: 'other'
		});
		expect(parseAppleMusicLink('not a link')).toEqual({ kind: 'other' });
	});
});
