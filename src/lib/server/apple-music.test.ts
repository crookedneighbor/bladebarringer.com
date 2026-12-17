import { songLink } from './apple-music';

describe('songLink', () => {
	it("gives the song's link without the affiliate param", () => {
		expect(
			songLink([
				{
					wrapperType: 'track',
					kind: 'song',
					trackViewUrl: 'https://music.apple.com/us/album/patterns/1876636225?i=1876636226&uo=4'
				}
			])
		).toBe('https://music.apple.com/us/album/patterns/1876636225?i=1876636226');
	});

	it('gives nothing for an ID that is not a song, like a music video', () => {
		expect(
			songLink([
				{
					wrapperType: 'track',
					kind: 'music-video',
					trackViewUrl: 'https://music.apple.com/us/music-video/patterns/123'
				}
			])
		).toBeUndefined();
		expect(songLink([])).toBeUndefined();
	});
});
