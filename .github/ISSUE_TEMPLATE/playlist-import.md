---
name: Playlist Import
about: For creating a task list for importing a new playlist
title: Create Playlist XXXX
labels: playlist-import
assignees: crookedneighbor
---

- [ ] Initial playlist import
  - [ ] Set the `APPLE_MUSIC_PLAYLIST_NAME` and `PLAYLIST_SLUG` env variables
  - [ ] run script `node ./scripts/populate-playlist.js`
- [ ] metadata
  - [ ] double check all buy links are for the correct song
  - [ ] add any missing buy links
  - [ ] add artist website links
  - [ ] verify explicit tag for each (songs Apple Music search missed aren't marked)
  - [ ] verify no id requires the populating script to be adjusted
  - [ ] add missing lyrics
  - [ ] add blurbs, lines and pull quotes for each song with the editor on the playlist's page (`/playlists/<slug>`, then **Edit playlist**)
- [ ] Playlist metadata
  - [ ] add metadata for playlist
  - [ ] draw cover art for playlist
- [ ] og-shares
  - [ ] mark which lyrics to share as part of og shares
  - [ ] generate og-shares
- [ ] update /playlists to include link to playlist
