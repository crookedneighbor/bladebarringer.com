import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appleMusicLink, lookupAppleMusicSong } from './lookup-song.js';
import { trackID } from '../track-id.js';

// The iTunes Search API allows about 20 requests a minute
const SEARCH_INTERVAL_MS = 3100;

/**
 * The songs on a playlist in the Music app on this Mac, read with AppleScript.
 * macOS asks once for permission to control Music.
 */
function readMusicPlaylist(name) {
	const script = `
		on run argv
			tell application "Music"
				set p to first user playlist whose name is (item 1 of argv)
				set out to (persistent ID of p) & linefeed
				repeat with t in tracks of p
					set out to out & (name of t) & tab & (artist of t) & tab & (album of t) & tab & (year of t) & tab & (duration of t) & linefeed
				end repeat
				return out
			end tell
		end run`;
	const [id, ...lines] = execFileSync('osascript', ['-e', script, name], { encoding: 'utf-8' })
		.trim()
		.split('\n');

	return {
		id,
		tracks: lines.map((line) => {
			const [name, artist, album, year, seconds] = line.split('\t');
			return { name, artist, album, year: Number(year), duration: Math.round(seconds * 1000) };
		})
	};
}

/**
 * Saves a song's artwork from the Music app's own copy, as a 640px JPEG like
 * the ones from Apple Music, and returns where it went
 */
function exportArtwork(playlistName, number) {
	const script = `
		on run argv
			tell application "Music"
				set p to first user playlist whose name is (item 1 of argv)
				set d to raw data of artwork 1 of track ((item 2 of argv) as integer) of p
			end tell
			set f to open for access (POSIX file (item 3 of argv)) with write permission
			set eof f to 0
			write d to f
			close access f
		end run`;
	const dir = mkdtempSync(join(tmpdir(), 'artwork-'));
	const original = join(dir, 'original');
	const jpeg = join(dir, 'artwork.jpg');
	execFileSync('osascript', ['-e', script, playlistName, String(number), original]);
	execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '640', original, '--out', jpeg], {
		stdio: 'ignore'
	});
	return jpeg;
}

/** The album's name, without Apple's " - Single" or " - EP" on the end */
export function albumTitle(album) {
	return album.replace(/ - (Single|EP)$/, '');
}

/**
 * A playlist from the Music app, in the shape the pages are written from. The
 * Apple Music link, artwork and explicit flag come from the iTunes Search API.
 * A song it can't find (its index misses some) gets its artwork from the Music
 * app, no link, and isn't marked explicit.
 */
export async function getPlaylist(name, slug) {
	const playlist = readMusicPlaylist(name);

	const tracks = {};
	for (const [index, song] of playlist.tracks.entries()) {
		if (index > 0) {
			await new Promise((resolve) => setTimeout(resolve, SEARCH_INTERVAL_MS));
		}
		const match = await lookupAppleMusicSong(song.artist, song.name, song.album).catch((error) => {
			console.error(`Could not search Apple Music for "${song.name}": ${error.message}`);
		});
		if (!match) {
			console.error(`No Apple Music match for "${song.name}" by ${song.artist}`);
		}

		const id = trackID(song.name);
		tracks[id] = {
			id,
			permalink: `/playlists/${slug}/${id}`,
			number: index + 1,
			name: song.name,
			artist: song.artist,
			album: albumTitle(song.album),
			img: match?.artworkUrl100.replace('100x100bb', '640x640bb'),
			// a file to copy instead, when there's no artwork from Apple Music
			artworkFile: match ? undefined : exportArtwork(name, index + 1),
			duration: song.duration,
			explicit: match?.trackExplicitness === 'explicit',
			yearReleased: song.year,
			appleMusicLink: match && appleMusicLink(match)
		};
	}

	return {
		id: playlist.id,
		slug,
		name,
		description: 'TODO',
		image: `/playlist-covers/${slug}.jpg`,
		tracks
	};
}
