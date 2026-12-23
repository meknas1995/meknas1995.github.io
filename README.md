# VIBEIFY

**FEEL THE MUSIC.** — *Music has a new feeling.*

A premium, full-featured music streaming platform: real search and playback
(up to 320 kbps) through a JioSaavn-compatible API, an editorial
cobalt-on-ink design, a persistent global player, playlists, liked songs,
library, mood discovery and a full-screen listening experience.

## Live

Deployed with GitHub Pages + GitHub Actions:
`https://<github-username>.github.io/vibeify-music/`

Every push to `main` triggers `.github/workflows/deploy.yml`
(checkout → setup-node → `npm ci` → build → upload-pages-artifact →
deploy-pages).

## Stack

- React + Vite + TypeScript
- Tailwind CSS v4
- React Router (HashRouter — GitHub Pages safe)
- Zustand (player, library, UI state; persisted to localStorage)
- Lucide icons, Framer Motion
- HTML5 Audio API (single global audio engine)

## API

Base: `https://saavn-extension.work06731.workers.dev`

| Endpoint | Response |
| --- | --- |
| `GET /api/search?q=<query>` | `{ tracks: [{ id, title, artist, duration, artworkURL, albumArtworkURL }] }` |
| `GET /api/stream?id=<trackId>` | `{ url, quality: "320kbps" }` |

CORS is `*`, so browser calls from GitHub Pages work.
`/api/album`, `/api/artist`, `/api/playlist`, `/api/lyrics` return 404 —
album/artist views are derived from search metadata, and lyrics are
unavailable. No endpoints or streams are invented.

## Features

- Home: hero, trending, featured moods, new releases, popular albums/artists,
  recommended, recently played, genres, daily discovery
- Explore + Discover Your Vibe mood collections (real API results)
- Search: debounced, recent history, Songs/Albums/Artists tabs, skeletons
- Album & artist pages derived from catalog metadata
- Global player: persistent across routes, shuffle, repeat off/all/one,
  queue (reorder/remove/play-next), full-screen player with artwork-derived
  background + visualizer, mobile mini-player, sleep timer, Media Session,
  expired-stream refetch
- Playlists: create/rename/describe/delete/reorder, artwork collage, persisted
- Library: liked songs, saved albums, followed artists, recently played
- Keyboard: Space, ←/→ seek, ↑/↓ volume, Ctrl/Cmd+K search
- Responsive: desktop sidebar, tablet collapsible, mobile bottom nav
- Accessibility: aria labels, focus rings, reduced-motion support

## Develop

```bash
npm install
npm run dev
```

## Build

```bash
npm run build   # tsc + vite build -> dist/
npm run preview
```

Vite `base` is `/vibeify-music/` for GitHub Pages.

## Brand

- Ink `#171817` · Panel `#20211F` · Cream `#F2F0E9` · Fog `#A7A8A3`
- Cobalt `#3454A1` · Border `#30312E` · Silver `#B9BAB6`
- Display: Fraunces · UI: Inter
- Logo: original V + sound-wave mark (`public/favicon.svg`)

Unofficial fan project. Music catalog via Krishna's JioSaavn-compatible
worker (based on the JioSaavn API by Sumit Kolhe).
