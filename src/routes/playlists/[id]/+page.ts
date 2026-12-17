export async function load({ params }) {
	// The playlist's intro, written in the body of its index page
	const intro = await import(`#lib/playlist-data/page-blurbs/${params.id}/index.svx`);

	return {
		intro: intro.default
	};
}
