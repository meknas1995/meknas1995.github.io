import type { Track } from '../types'
import { albumTitleOf, dedupe, leadArtist, normTitle, preferFullLength } from '../utils/format'
import { searchRich, searchTracks } from './api/saavn'

const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5)

/** Drop tracks already heard (same id or same normalized title). */
function fresh(tracks: Track[], exclude: Track[]): Track[] {
  const ids = new Set(exclude.map((t) => t.id))
  const titles = new Set(exclude.map((t) => normTitle(t.title)))
  return tracks.filter((t) => !ids.has(t.id) && !titles.has(normTitle(t.title)))
}

/**
 * Similar songs for a seed track: same lead artist first, then the album,
 * then other credited artists. Real search results only — nothing invented.
 */
export async function similarTracks(seed: Track, exclude: Track[] = [], count = 20): Promise<Track[]> {
  const artist = leadArtist(seed)
  const album = albumTitleOf(seed)
  const others = seed.artist
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && p.toLowerCase() !== artist.toLowerCase())
    .slice(0, 2)

  const queries = [artist, album !== seed.title ? album : '', ...others].filter(Boolean)
  const results = await Promise.allSettled(queries.map((q) => searchRich(q, 16)))
  const pools = results.map((r) => (r.status === 'fulfilled' ? r.value : []))

  // Interleave pools so radio doesn't become one artist back-to-back.
  const mixed: Track[] = []
  const maxLen = Math.max(0, ...pools.map((p) => p.length))
  for (let i = 0; i < maxLen; i++) {
    for (const pool of pools) if (pool[i]) mixed.push(pool[i])
  }
  return preferFullLength(fresh(dedupe(mixed), [seed, ...exclude]), 8).slice(0, count)
}

/** Radio queue seeded by a song: the song first, then similar songs. */
export async function radioFromTrack(seed: Track): Promise<Track[]> {
  const similar = await similarTracks(seed, [], 24)
  return [seed, ...shuffle(similar.slice(0, 6)), ...similar.slice(6)]
}

/** Radio queue seeded by an artist name. */
export async function radioFromArtist(name: string): Promise<Track[]> {
  const [main, hits] = await Promise.allSettled([
    searchRich(name, 18),
    searchTracks(`best of ${name}`),
  ])
  const pool = dedupe([
    ...(main.status === 'fulfilled' ? main.value : []),
    ...(hits.status === 'fulfilled' ? hits.value : []),
  ])
  return shuffle(preferFullLength(pool, 8)).slice(0, 25)
}
