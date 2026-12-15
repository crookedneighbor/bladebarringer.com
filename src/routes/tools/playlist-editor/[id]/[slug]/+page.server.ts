import { error, fail } from '@sveltejs/kit';
import { readSVX, writeSVX } from '#lib/server/svx-file.js';
import { tidyLines, type LyricLine, type Track } from '#lib/playlists/playlist.js';
import { existingSVX, isTODO, pageFromText, requireDev } from '../../editor.server.js';

export const prerender = false;

export async function load({ params }) {
	requireDev();
	const { metadata: playlist } = await readSVX(existingSVX(params.id));
	const slugs = (playlist.tracks as string).split('|');
	const index = slugs.indexOf(params.slug);
	if (index === -1) {
		error(404, 'Not Found');
	}

	const { metadata, page } = await readSVX(existingSVX(params.id, params.slug));
	const track = metadata as Track;

	return {
		og: { title: `Editing ${track.name}`, description: '', image: '' },
		playlist: { id: params.id, name: playlist.name as string, count: slugs.length },
		track: {
			slug: params.slug,
			number: track.number,
			name: track.name,
			artist: track.artist,
			album: track.album,
			buyLink: track.buyLink,
			img: track.img,
			permalink: track.permalink,
			explicit: Boolean(track.explicit),
			artistWebsite: track.artistWebsite ?? '',
			lines: track.lines ?? []
		},
		blurb: isTODO(page) ? '' : page.trim(),
		previous: slugs[index - 1],
		next: slugs[index + 1]
	};
}

/** Only the fields a lyric line has, from the editor's JSON */
function parseLines(json: string): LyricLine[] | undefined {
	let parsed: unknown;
	try {
		parsed = JSON.parse(json);
	} catch {
		return;
	}
	if (!Array.isArray(parsed)) {
		return;
	}
	return parsed.map((line) => {
		const clean: LyricLine = {};
		if (typeof line?.position === 'number') clean.position = line.position;
		if (typeof line?.words === 'string') clean.words = line.words;
		if (line?.spacer === true) clean.spacer = true;
		if (line?.share === true) clean.share = true;
		return clean;
	});
}

export const actions = {
	async default({ params, request }) {
		requireDev();
		const path = existingSVX(params.id, params.slug);
		const form = await request.formData();
		const lines = parseLines(String(form.get('lines') ?? ''));
		if (!lines) {
			return fail(400, { message: 'Could not read the lyrics' });
		}

		const { metadata } = await readSVX(path);
		const blurb = String(form.get('blurb') ?? '');
		const artistWebsite = String(form.get('artistWebsite') ?? '').trim();
		writeSVX(path, pageFromText(blurb.trim() ? blurb : 'TODO'), {
			...metadata,
			explicit: form.get('explicit') === 'on',
			lines: tidyLines(lines),
			artistWebsite: artistWebsite || undefined
		});
		return { saved: true };
	}
};
