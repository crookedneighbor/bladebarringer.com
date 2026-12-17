import { parseBandcampPage } from './bandcamp-page';

const page = (properties: string) =>
	`<html><head><meta name="bc-page-properties" content="${properties}"></head></html>`;

describe('parseBandcampPage', () => {
	it('reads the track ID from a song page', () => {
		expect(
			parseBandcampPage(
				page(
					'{&quot;item_type&quot;:&quot;t&quot;,&quot;item_id&quot;:2402256404,&quot;tralbum_page_version&quot;:0}'
				)
			)
		).toEqual({ kind: 'track', id: 2402256404 });
	});

	it('knows an album page, which has no single track to play', () => {
		expect(
			parseBandcampPage(page('{&quot;item_type&quot;:&quot;a&quot;,&quot;item_id&quot;:123}'))
		).toEqual({ kind: 'album' });
	});

	it('knows a page that is not Bandcamp', () => {
		expect(parseBandcampPage('<html><title>A record store</title></html>')).toEqual({
			kind: 'other'
		});
	});
});
