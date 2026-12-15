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

## Spotify Playlist Scripts

The script to setup a new playlist page do a bunch of things.

1. Creates a `.svx` file for the playlist and each of the tracks.
1. Imports the lyrics
1. Populates buy links from Bandcamp

For this to work, we need to set a few environmental variables. First thing, [login to Spotify in a browser](https://spotify.com/login).

Once you're logged in, follow these steps to get the `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` enviromental variables. If you've already done this once, you shouldn't need to fetch them again.

- Navigate to the [Spotify Dashboard](https://developer.spotify.com/dashboard)
- Go to the settings for your app (or create a new one)
- Copy the client ID and client secrent and set them as the `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` env variables.

If you are importing the playlist for the first time, it will also attempt to import the lyrics for the song, which need additional credentials. To find them, follow these steps:

- Go to [the Spotify lyrics page](https://open.spotify.com/lyrics)
- Open the dev tools (may need to use the menu bar, Spotify has right clicking disabled)
- Inspect the network request for [/color-lyrics](https://spclient.wg.spotify.com/color-lyrics) and grab the `Authorization` header and the `Client-Token` header
- Save the `Authorization` header (without the Bearer prefix) in the `SPOTIFY_LYRICS_ACCESS_TOKEN` environmental variable
- Save the `Client-Token` header in the `SPOTIFY_LYRICS_CLIENT_TOKEN` environmental variable

These values expire, so you may need to repeat the process if too much time passes between fetching them and making the requests.

Finally, set the `SPOTIFY_PLAYLIST_ID` and `PLAYLIST_SLUG` evironmental variables. To find the `SPOTIFY_PLAYLIST_ID`, simply copy the link to the playlist on Spotify, and copy the id portion from the link. For the `PLAYLIST_SLUG`, set it to whatever you want the slug of the url to be. For instance, for a 2024 playlist, the slug could be `2024`.

Finally, from the root of the repo, run:

```bash
node ./scripts/populate-playlist.js
```

## Tools

There are a couple of pages under `/tools` for finishing off a playlist after the script has run. They're not linked from anywhere on the site, and they only work with the development server running (`npm run dev`), not on the live site.

### Lyric Parser

[`/tools/lyric-parser`](http://localhost:5173/tools/lyric-parser) times lyrics by hand, for songs where the playlist script couldn't get synced lyrics from Spotify (the track's `.svx` file ends up with `lines: []`). You tap along with the song, and it writes out the `lines` for the track's frontmatter.

1. Log in to Spotify in the same browser, so the player plays the whole song.
1. Paste the track's Spotify ID into the box where the player goes. It's the `spotifyID` in the track's `.svx` file, or the id portion of the song's Spotify link. A Play/Pause button shows up in place of the box.
1. Paste the lyrics into the Lyrics box: one line of the song per line, with a blank line between verses.
1. Click somewhere on the page outside the boxes, so the keys aren't typing into them, then press Play.
1. Press <kbd>Space</kbd> or <kbd>Enter</kbd> as each line starts to be sung. The line being waited on is outlined in red. Blank lines are added as `{ spacer: true }` on their own. Press <kbd>Backspace</kbd> to take back the last line.
1. Once the last line is in, copy everything from `lines: [` to `]` on the right, and paste it over the `lines` in the track's `.svx` file (in `src/lib/playlist-data/page-blurbs/<playlist slug>/`).

### Playlist Share Images

[`/tools/playlist-share-image/<playlist slug>`](http://localhost:5173/tools/playlist-share-image/2024) makes the image that shows up when a song's page is shared: the track's number, name and artist, a few lines of its lyrics, and its cover art.

1. Pick the lyrics for each image: add `share: true` to those lines in the track's `.svx` file. Only those lines are shown, so keep it to a few:

   ```
   lines: [
      { position: 19916, words: "My cross flew out the window with me", share: true },
      { position: 24698, words: "When I decided to be", share: true },
      { spacer: true },
      { position: 73718, words: "Found 'em heading south" }
   ]
   ```

1. Go to the page for the playlist, using its slug: for the 2024 playlist, [`/tools/playlist-share-image/2024`](http://localhost:5173/tools/playlist-share-image/2024). It shows a preview of every track's image.
1. Press **Generate Share Images** at the bottom of the page. Each image is saved as a PNG to `static/og-shares/playlists/<playlist slug>/<track id>.png`, replacing any that were already there.
1. Commit the new images. Each song's page uses its image as its `og:image`.

The image for the playlist as a whole (`static/og-shares/playlists/<playlist slug>.jpg`) isn't made by this tool.
