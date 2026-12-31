import { error } from '@sveltejs/kit';

export async function load({ data, parent, params }) {
	const { tracks, playlist, og } = await parent();
	const track = tracks.find((track) => track.id === params.slug);
	if (!track) {
		return error(404, 'Not Found');
	}

	const pageBlurb = await import(`#lib/playlist-data/page-blurbs/${params.id}/${params.slug}.svx`);

	return {
		...data,
		og: {
			...og,
			title: `${track.number}. ${track.name} by ${track.artist}`,
			description: `Track number ${track.number} from my playlist "${playlist.name}"`,
			image: `/og-shares/playlists/${playlist.slug}/${track.id}.png`
		},
		track,
		pageBlurb: pageBlurb.default
	};
}
