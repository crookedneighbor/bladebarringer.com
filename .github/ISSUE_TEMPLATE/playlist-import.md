---
name: Playlist Import
about: For creating a task list for importing a new playlist
title: Create Playlist XXXX
labels: playlist-import
assignees: crookedneighbor
---

Work is on the `playlist-XXXX` branch. Fill in everything after the import with the editor: `npm run dev`, open `/playlists/XXXX`, press **Edit playlist**. The song list marks what each song still needs.

- [ ] Initial playlist import
  - [ ] Set the `APPLE_MUSIC_PLAYLIST_NAME` and `PLAYLIST_SLUG` env variables
  - [ ] run script `node ./scripts/populate-playlist.js`
- [ ] Song details
  - [ ] double check all buy links are for the correct song
  - [ ] add missing buy links
  - [ ] add artist website links
  - [ ] add missing Apple Music links
  - [ ] verify explicit tag for each (songs without an Apple Music link aren't marked)
  - [ ] verify no id requires the populating script to be adjusted
  - [ ] add missing lyrics, or confirm the song is instrumental
  - [ ] pick the lines to share
  - [ ] add blurbs and pull quotes
- [ ] Playlist details
  - [ ] name and description
  - [ ] intro
  - [ ] generate a cover in the editor, or draw one, save it as `static/playlist-covers/XXXX.jpg` and point `image` at it
- [ ] Share images (saved from the editor once lines are picked and the cover is in)
  - [ ] song share images
  - [ ] playlist share image
- [ ] add `XXXX` to `publicPlaylists` in `src/routes/playlists/+page.server.ts`
- [ ] merge the playlist's pull request
