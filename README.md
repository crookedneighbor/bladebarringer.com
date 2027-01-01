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
1. Picks a color from each song's cover for its page (`color` in its `.svx`). Covers in black and white get one of the site's colors instead
1. Populates buy links and the embedded player from Bandcamp

It needs no accounts or keys. macOS asks once for permission to control Music.

Set the `APPLE_MUSIC_PLAYLIST_NAME` and `PLAYLIST_SLUG` environmental variables. `APPLE_MUSIC_PLAYLIST_NAME` is the playlist's name in the Music app, exactly as it appears there. For the `PLAYLIST_SLUG`, set it to whatever you want the slug of the url to be. For instance, for a 2024 playlist, the slug could be `2024`.

Running it again keeps everything you've written and edited in the existing files, and only looks up songs that are new to the playlist.

From the root of the repo, run:

```bash
node ./scripts/populate-playlist.js
```

### Filling in a playlist

With the dev server running (`npm run dev`), open the playlist's page (for instance, [/playlists/2025](http://localhost:5173/playlists/2025)) and press **Edit playlist** in the bottom left. A panel down the side edits whichever page is open, and the page follows along as you type. On the playlist's page, it's the name, description and intro, and each song in the list is marked with what it still needs. On a song's page, it's the blurb (start a line with `##` to make it big, with links that search for reviews to quote, and a way to insert pull quotes), and the artist's website, buy link, Apple Music link, the explicit tag, and the page's color (to use another than the one from its cover). It saves straight into the `.svx` files (⌘S works), and stays on as you move between songs.

**Generate Playlist Cover**, on the playlist's page, makes a cover from the songs' artwork and the playlist's name. Start from a preset, then adjust how the artwork is blended or put side by side, where the title goes, and its colors and border, or shuffle the songs. Saving writes it to `static/playlist-covers/<slug>-generated.jpg`, with its settings in the playlist's `index.svx` so it can be adjusted later. It never writes over a cover made by hand, and you can go back to that one. Bump `COVER_VERSION` in `src/lib/playlists/cover.ts` after changing how covers are drawn.

The song page also draws the song's share image (the picture a link to the song shows) from its number, name, artist and cover, and saving saves it to `static/og-shares/playlists/<slug>/<song>.png` whenever the saved one is missing or out of date. The song list marks each song's image, and has a button that makes every missing or out-of-date one. The playlist page draws the playlist's own share image the same way (its cover, year, title and every song's cover), and saving the playlist saves it to `static/og-shares/playlists/<slug>.png`. Bump `CARD_VERSION` in `src/lib/playlists/share-card.ts` after changing either design, so every image counts as out of date. It only runs on the dev server; the site's build leaves it out.

### Editing the home page

With the dev server running, open [the home page](http://localhost:5173/) and press **Edit home page** in the bottom left. Clicking any of its words goes to them in a panel down the side, and the page follows along as you type. In the heading and intro, which are Markdown, links are ledges the characters can stand on, and the letters of `==a word==` can be picked up. The characters are away while you edit. **Save** (or ⌘S) writes it all into `src/lib/home.ts`. The button is only there on the dev server.

Under the grass is a layer for each year, with what I was working on and that year's playlist, if it has one. **Add a year** in the panel adds one, and **Delete** takes one off the home page, leaving its playlist alone. After adding a playlist to `publicPlaylists` in `src/lib/server/playlists.ts`, add its year here too.

### Editing the timeline

With the dev server running, open [/timeline](http://localhost:5173/timeline) and press **Edit timeline** in the bottom left. Clicking a card, contribution or game opens it in a panel down the side, and the timeline follows along as you type, Markdown and all. **Save** (or ⌘S) writes every change into `src/lib/timeline.ts` and `src/lib/games.ts` at once. The button is only there on the dev server.
