import type { Album, Artist, Track } from '../types'

export const fmtTime = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

export const cleanTitle = (t: string) =>
  t.replace(/\s*\(From\s+"[^"]+"\)\s*/gi, '').replace(/\s*\(From\s+[^)]+\)\s*/gi, '').trim()

export const albumTitleOf = (t: Track) => {
  const m = t.title.match(/\(From\s+"([^"]+)"\)/i) || t.title.match(/\(From\s+([^)]+)\)/i)
  return m ? m[1].trim() : cleanTitle(t.title)
}

export const primaryArtist = (artist: string) => artist.split(',')[0]?.trim() || artist

export const displayArtist = (artist: string, query = '') => {
  const parts = artist.split(',').map((p) => p.trim()).filter(Boolean)
  if (query) {
    const i = parts.findIndex((p) => p.toLowerCase().includes(query.toLowerCase()))
    if (i > 1) {
      const [hit] = parts.splice(i, 1)
      parts.splice(1, 0, hit)
    }
  }
  return parts.slice(0, 2).join(', ')
}

const SUFFIXES = [
  'trending version', 'slowed reverb', 'slowed+reverb', 'sped up', 'bass boosted',
  'lofi', 'lo-fi', 'remix', 'reprise', 'version', 'cover', 'unplugged', '8d',
  'official audio', 'official video', 'audio', 'video', 'cv',
]

export const normTitle = (t: string) => {
  let s = cleanTitle(t).toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\[.*?\]/g, ' ')
    .replace(/\bfeat\.?\b.*$/, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  let changed = true
  while (changed) {
    changed = false
    for (const suf of SUFFIXES) {
      if (s.endsWith(' ' + suf)) {
        s = s.slice(0, -(suf.length + 1)).trim()
        changed = true
      }
    }
  }
  return s
}

const artistTokens = (a: string) =>
  new Set(a.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))

export function dedupe(tracks: Track[]): Track[] {
  const out: Track[] = []
  const seen: { title: string; tokens: Set<string> }[] = []
  for (const t of tracks) {
    const title = normTitle(t.title)
    const tokens = artistTokens(t.artist)
    const dup = seen.some(
      (s) => s.title === title && [...tokens].some((tok) => s.tokens.has(tok)),
    )
    if (!dup) {
      out.push(t)
      seen.push({ title, tokens })
    }
  }
  return out
}

export function dedupeTitles(tracks: Track[]): Track[] {
  const seen = new Set<string>()
  return tracks.filter((t) => {
    const k = normTitle(t.title)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

export function rankTracks(tracks: Track[], query: string): Track[] {
  const q = query.toLowerCase().trim()
  if (!q) return tracks
  const score = (t: Track) => {
    const a = t.artist.toLowerCase()
    const title = t.title.toLowerCase()
    let s = 0
    if (a.includes(q)) s += 100
    for (const w of q.split(/\s+/)) {
      if (w.length > 2 && a.includes(w)) s += 20
      if (w.length > 2 && title.includes(w)) s += 8
    }
    if (title.includes(q)) s += 30
    return s
  }
  return [...tracks].sort((x, y) => score(y) - score(x))
}

export function deriveAlbums(tracks: Track[]): Album[] {
  const map = new Map<string, Album>()
  for (const t of tracks) {
    const title = albumTitleOf(t)
    const key = title.toLowerCase()
    const existing = map.get(key)
    if (existing) {
      if (!existing.tracks.some((x) => x.id === t.id)) existing.tracks.push(t)
    } else {
      map.set(key, {
        key,
        title,
        artist: primaryArtist(t.artist),
        artwork: t.artwork,
        tracks: [t],
      })
    }
  }
  return [...map.values()]
}

export function deriveArtists(tracks: Track[]): Artist[] {
  const map = new Map<string, Artist>()
  for (const t of tracks) {
    for (const name of t.artist.split(',').map((p) => p.trim()).filter(Boolean).slice(0, 2)) {
      const existing = map.get(name.toLowerCase())
      if (existing) {
        if (!existing.tracks.some((x) => x.id === t.id)) existing.tracks.push(t)
      } else {
        map.set(name.toLowerCase(), { name, artwork: t.artwork, tracks: [t] })
      }
    }
  }
  return [...map.values()].sort((a, b) => b.tracks.length - a.tracks.length)
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
