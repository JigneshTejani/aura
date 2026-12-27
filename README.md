# Aura Player

A music player for the songs in your own Google Drive. One code for the Mac and the iPhone.

**Open it:** https://jigneshtejani.github.io/aura

`index.html` looks at the device. A computer with Chrome, Edge or Brave gets the Mac player. Everything else gets the iPhone player.

## Files

| File | What it does |
|---|---|
| `index.html` | The one page for every device |
| `css/player.css` | How Aura Player looks |
| `css/phone.css` | What looks different on the iPhone |
| `js/brain.js` | Moods, taste, mixes and suggestions |
| `js/map.js` | Draws the map of moods |
| `js/core.js` | Library, saving, playing, equalizer |
| `js/share.js` | Keeps the player data the same on the Mac and the iPhone |
| `js/phone.js` | Only for the iPhone: Google Drive, saved songs, lock screen |
| `js/look.js` | Now playing and its swipe, artists, albums, genres, equalizer page |
| `js/ui.js` | Pages, menus, buttons and the start |
| `sw.js` | Opens Aura Player without internet and finds new versions |
| `assets/` | Logo, fonts, and the small neural network that listens to songs |
| `start-aura.command`, `aura-server.py` | Only for Discover: double-click `start-aura.command` on the Mac to find new songs |

The files in `js/` share their names with each other. That is why the order in `index.html` matters.

Some short names are used everywhere: `S` is the state of the player, `S.data` is what gets saved, `S.hist` is the listening history, `au` is the audio element that plays now, `$('id')` finds an element.

## Where the data is

No songs and no player data are on GitHub. Everything is in the Google Drive folder **Music**:

- the songs
- `_Aura Sync`: history, statistics, favorites, playlists and moods

The Mac reads and writes that folder on its own disk, and the Google Drive app carries the changes. The iPhone uses the Google Drive API. Each device writes only its own files in `_Aura Sync` (`mac*.gz` and `iphone*.gz`) and takes in the files of the other one, so nothing gets overwritten.

## Changing something

1. Change the files.
2. Change `VERSION` in `sw.js`. Without this, the Mac and the iPhone keep showing the old version.
3. Commit and push. GitHub Pages puts it online after about a minute.
