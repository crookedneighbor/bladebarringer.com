# bladebarringer.com

## Installing

```bash
npm install
```

## Developing

Start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

## Playlist Scripts

The script to set up a new playlist page does a bunch of things.

1. Reads the playlist from the Music app on your Mac
1. Creates a `.svx` file for the playlist and each of the tracks
1. Finds each song on Apple Music (with the iTunes Search API) for its link, artwork and explicit tag. Songs it can't find get their artwork from the Music app instead
1. Imports the lyrics from [LRCLIB](https://lrclib.net)
1. Populates buy links and the embedded player from Bandcamp

It needs no accounts or keys. macOS asks once for permission to control Music.

Set the `APPLE_MUSIC_PLAYLIST_NAME` and `PLAYLIST_SLUG` environmental variables. `APPLE_MUSIC_PLAYLIST_NAME` is the playlist's name in the Music app, exactly as it appears there. For the `PLAYLIST_SLUG`, set it to whatever you want the slug of the url to be. For instance, for a 2024 playlist, the slug could be `2024`.

Running it again keeps everything you've written and edited in the existing files, and only looks up songs that are new to the playlist.

From the root of the repo, run:

```bash
node ./scripts/populate-playlist.js
```

### Filling in a playlist

With the dev server running (`npm run dev`), open `/tools/playlist-editor/<slug>` (for instance, [/tools/playlist-editor/2025](http://localhost:5173/tools/playlist-editor/2025)) to write the playlist's name, description and intro, and see which songs still need their blurb and lines. Each song has its own page in the editor for picking the lines to share, breaking verses, writing the blurb, inserting pull quotes, and setting the artist's website and the explicit tag. It saves straight into the `.svx` files (⌘S works), with the real page beside it as a preview.

The song page also draws the song's share image (the picture a link to the song shows) from its number, name, artist, cover and the lines picked, and saving saves it to `static/og-shares/playlists/<slug>/<song>.png` whenever the saved one is missing or out of date. The song list marks each song's image, and has a button that makes every missing or out-of-date one. The playlist page draws the playlist's own share image the same way (its cover, year, title and every song's cover), and saving the playlist saves it to `static/og-shares/playlists/<slug>.png`. Bump `CARD_VERSION` in `src/lib/playlists/share-card.ts` after changing either design, so every image counts as out of date. It only runs on the dev server; the site's build leaves it out.
