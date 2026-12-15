import 'dotenv/config';
import { getPlaylist } from './apple-music/playlist.js';
import { lookupTrack } from './bandcamp/lookup-track.js';
import {
	writeFileSync,
	readFileSync,
	existsSync,
	createWriteStream,
	mkdirSync,
	copyFileSync
} from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { compile } from 'mdsvex';
import { getLyrics } from './lrclib/lyrics.js';
import { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';

// The name of the playlist in the Music app on this Mac, and the slug for its page
const { APPLE_MUSIC_PLAYLIST_NAME, PLAYLIST_SLUG } = process.env;

async function parseSVX(pathToFile) {
	const existingFileData = readFileSync(pathToFile, 'utf-8');
	let page = existingFileData.split('---\n').at(-1);
	if (!existingFileData.startsWith('---')) {
		page = `\n${page}`;
	}
	const { data } = await compile(existingFileData);

	return {
		page,
		metadata: data.fm || {}
	};
}

function formatValue(val) {
	if (Array.isArray(val)) {
		const values = val
			.map((v) => {
				return ` { ${Object.entries(v)
					.map(([key, val]) => `${key}: ${JSON.stringify(val)}`)
					.join(', ')} }`;
			})
			.join(',\n  ');
		return `[
  ${values}
]`;
	}
	return String(val);
}

async function writeSVX(pathToFile, pageData, obj) {
	const metadata = Object.keys(obj).reduce((str, key) => {
		// a song without, say, an Apple Music match leaves the field out
		if (obj[key] === undefined) {
			return str;
		}
		const value = formatValue(obj[key]);
		if (str) {
			str += '\n';
		}
		str += `${key}: ${value}`;
		return str;
	}, '');
	writeFileSync(
		pathToFile,
		`---
${metadata}
---
${pageData}`,
		'utf-8'
	);
}

async function populatePageDescriptions(playlist) {
	const { slug } = playlist;
	const path = resolvePath('src', 'lib', 'playlist-data', 'page-blurbs', slug);
	mkdirSync(path, { recursive: true });
	const indexPath = resolvePath(path, 'index.svx');
	let indexPage = `
TODO`;

	const indexPageData = {
		...playlist,
		permalink: `/playlists/${playlist.slug}`,
		tracks: Object.keys(playlist.tracks).join('|')
	};

	if (existsSync(indexPath)) {
		const { page, metadata } = await parseSVX(indexPath);
		indexPage = page;
		// overrides
		indexPageData.name = metadata.name;
		indexPageData.description = metadata.description;
		indexPageData.image = metadata.image;
	}

	writeSVX(indexPath, indexPage, indexPageData);

	const playlistArtPath = resolvePath('static', 'playlist-art', playlist.slug);
	mkdirSync(playlistArtPath, { recursive: true });

	const tracks = Object.values(playlist.tracks);
	await Promise.all(
		tracks.map(async (track) => {
			const previousTrack = tracks.find((t) => t.number === track.number - 1);
			const nextTrack = tracks.find((t) => t.number === track.number + 1);

			track.previousLink = previousTrack?.permalink ?? '';
			track.nextLink = nextTrack?.permalink ?? '';

			const pathToFile = resolvePath(path, `${track.id}.svx`);
			let pageData = `
TODO`;
			if (existsSync(pathToFile)) {
				const { page, metadata } = await parseSVX(pathToFile);
				pageData = page;
				// overwrite these fields
				// becaue we may have made manual edits to these
				// props after the initial sync
				// these can be undefined, for songs that aren't on Bandcamp or Apple Music
				for (const key of ['buyLink', 'bandcampID', 'appleMusicLink']) {
					if (metadata[key]) {
						track[key] = metadata[key];
					}
				}
				track = {
					...track,
					lines: metadata.lines,
					artistWebsite: metadata.artistWebsite,
					img: metadata.img,
					explicit: metadata.explicit
				};
			} else {
				const bandcampTrack = await lookupTrack(
					track.artist.toLowerCase(),
					track.name.toLowerCase()
				);
				if (bandcampTrack) {
					track.buyLink = bandcampTrack.url;
					track.bandcampID = bandcampTrack.id;
				}

				const lyrics = await getLyrics(track);
				track.lines = lyrics ?? [];
				delete track.album;

				const trackArtPath = resolvePath(playlistArtPath, `${track.id}.jpg`);
				if (track.artworkFile) {
					copyFileSync(track.artworkFile, trackArtPath);
					delete track.artworkFile;
				} else {
					await fetch(track.img).then((res) => {
						const fileStream = createWriteStream(trackArtPath, { flags: 'wx' });
						return finished(Readable.fromWeb(res.body).pipe(fileStream));
					});
				}
				track.img = `/playlist-art/${playlist.slug}/${track.id}.jpg`;
			}
			writeSVX(pathToFile, pageData, track);
		})
	);
}

async function populatePlaylistPage() {
	const playlist = await getPlaylist(APPLE_MUSIC_PLAYLIST_NAME, PLAYLIST_SLUG);

	await populatePageDescriptions(playlist);
}

populatePlaylistPage();
