import type { Track } from '../types'
import { cleanTitle, leadArtist, normTitle } from '../utils/format'

/**
 * Lyrics via LRCLIB (verified 2026-12-23, CORS `access-control-allow-origin: *`):
 *   GET https://lrclib.net/api/get?artist_name=&track_name=
 *   GET https://lrclib.net/api/search?q=   (fallback, matched by duration)
 * Returns syncedLyrics ([mm:ss.xx] lines) and/or plainLyrics.
 */
export interface LyricLine {
  time: number
  text: string
}
export interface Lyrics {
  synced: LyricLine[] | null
  plain: string | null
  instrumental: boolean
}

interface LrclibRecord {
  trackName?: string
  artistName?: string
  duration?: number
  instrumental?: boolean
  plainLyrics?: string | null
  syncedLyrics?: string | null
}

const cache = new Map<string, Lyrics | null>()
const inflight = new Map<string, Promise<Lyrics | null>>()

/** Strip decorations LRCLIB won't know: "(From …)", brackets, version tags. */
export function lyricsTitle(title: string): string {
  return cleanTitle(title)
    .replace(/\(.*?\)/g, ' ')
    .replace(/\[.*?\]/g, ' ')
    .replace(/\b(trending version|slowed reverb|sped up|bass boosted|lofi|lo-fi|remix|reprise|cover|unplugged|8d|official audio|official video)\b/gi, ' ')
    .replace(/\s*[-–|]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseSynced(raw: string): LyricLine[] {
  const lines: LyricLine[] = []
  for (const row of raw.split('\n')) {
    const stamps = [...row.matchAll(/\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g)]
    if (!stamps.length) continue
    const text = row.replace(/\[[^\]]*\]/g, '').trim()
    for (const m of stamps) {
      const frac = m[3] ? Number(`0.${m[3]}`) : 0
      lines.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text })
    }
  }
  return lines.sort((a, b) => a.time - b.time)
}

const toLyrics = (r: LrclibRecord | null | undefined): Lyrics | null => {
  if (!r) return null
  if (r.instrumental) return { synced: null, plain: null, instrumental: true }
  const synced = r.syncedLyrics ? parseSynced(r.syncedLyrics) : null
  const plain = r.plainLyrics?.trim() ? r.plainLyrics.trim() : null
  if (!synced?.length && !plain) return null
  return { synced: synced?.length ? synced : null, plain, instrumental: false }
}

async function fetchJson(url: string, timeoutMs = 7000): Promise<unknown> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'Lrclib-Client': 'VIBEIFY' } })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`LRCLIB ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

async function fetchLyrics(track: Track): Promise<Lyrics | null> {
  const title = lyricsTitle(track.title)
  const artist = leadArtist(track)
  if (!title) return null

  // 1) Exact get by artist + title.
  try {
    const data = (await fetchJson(
      `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`,
    )) as LrclibRecord | null
    const hit = toLyrics(data)
    if (hit) return hit
  } catch {
    /* fall through to search */
  }

  // 2) Search fallback: title match first, then closest duration.
  try {
    const results = (await fetchJson(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`)}`,
    )) as LrclibRecord[] | null
    if (!Array.isArray(results) || !results.length) return null
    const want = normTitle(title)
    const scored = results
      .map((r) => {
        const nameOk = normTitle(r.trackName || '') === want
        const artistOk = (r.artistName || '')
          .toLowerCase()
          .split(/[^a-z]+/)
          .some((w) => w.length > 2 && artist.toLowerCase().includes(w))
        const durDiff =
          track.duration && r.duration ? Math.abs(r.duration - track.duration) : 999
        return { r, score: (nameOk ? 0 : 1000) + (artistOk ? 0 : 500) + durDiff }
      })
      .sort((a, b) => a.score - b.score)
    for (const { r, score } of scored.slice(0, 3)) {
      if (score > 1600) break // too far from this track to trust
      const hit = toLyrics(r)
      if (hit) return hit
    }
    return null
  } catch {
    return null
  }
}

const lyricsKey = (track: Track) =>
  `${normTitle(track.title)}|${leadArtist(track).toLowerCase()}`

/**
 * Synchronous cache peek: lyrics (or null = known-none) if already fetched,
 * undefined if not fetched yet. Lets the panel render instantly, no skeleton.
 */
export function peekLyrics(track: Track): Lyrics | null | undefined {
  const key = lyricsKey(track)
  return cache.has(key) ? (cache.get(key) ?? null) : undefined
}

/** Fire-and-forget background fetch so lyrics are ready before the panel opens. */
export function prefetchLyrics(track: Track | null | undefined): void {
  if (!track) return
  if (peekLyrics(track) !== undefined) return
  void getLyrics(track).catch(() => null)
}

export function getLyrics(track: Track): Promise<Lyrics | null> {
  const key = lyricsKey(track)
  if (cache.has(key)) return Promise.resolve(cache.get(key) ?? null)
  const existing = inflight.get(key)
  if (existing) return existing
  const run = fetchLyrics(track)
    .then((lyrics) => {
      cache.set(key, lyrics)
      return lyrics
    })
    .catch(() => null)
    .finally(() => inflight.delete(key))
  inflight.set(key, run)
  return run
}
