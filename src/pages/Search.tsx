import { Clock, Search as SearchIcon, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlbumCard, ArtistCard, MoodCard } from '../components/cards/CollectionCards'
import { TrackRow } from '../components/cards/TrackCard'
import { ArtistAvatar } from '../components/common/ArtistAvatar'
import { EmptyState, ErrorState, PageShell } from '../components/common/ui'
import { COLLECTIONS, searchRich } from '../services/api/saavn'
import { useLibrary } from '../store/library'
import type { Track } from '../types'
import { deriveAlbums, deriveArtists } from '../utils/format'

type Tab = 'songs' | 'albums' | 'artists'

export default function SearchPage() {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<Tab>('songs')
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(false)
  // Query whose request has fully settled; empty state may only show for it,
  // never in the gap between query changing and the effect starting.
  const [settledQuery, setSettledQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)
  const history = useLibrary((s) => s.searchHistory)
  const pushSearch = useLibrary((s) => s.pushSearch)
  const clearHistory = useLibrary((s) => s.clearSearchHistory)
  const seq = useRef(0)

  // Debounced instant search
  useEffect(() => {
    const t = setTimeout(() => setQuery(input.trim()), 380)
    return () => clearTimeout(t)
  }, [input])

  useEffect(() => {
    if (!query) {
      setTracks([])
      setLoading(false)
      setError(null)
      setSettledQuery('')
      return
    }
    const mySeq = ++seq.current
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    searchRich(query, 18, ctrl.signal)
      .then((t) => {
        if (seq.current === mySeq) {
          setTracks(t)
          setSettledQuery(`${query}:${nonce}`)
        }
      })
      .catch((e) => {
        if (seq.current === mySeq && !ctrl.signal.aborted) {
          setError(e instanceof Error ? e.message : 'Search failed')
          setSettledQuery(`${query}:${nonce}`)
        }
      })
      .finally(() => {
        if (seq.current === mySeq) setLoading(false)
      })
    return () => ctrl.abort()
  }, [query, nonce])

  const albums = useMemo(() => deriveAlbums(tracks), [tracks])
  const artists = useMemo(() => deriveArtists(tracks), [tracks])
  // Full artist names only — never title word fragments ("Tu", "Mil"…).
  const suggestions = useMemo(() => {
    if (!query || settledQuery !== `${query}:${nonce}`) return []
    const counts = new Map<string, number>()
    for (const t of tracks) {
      for (const part of t.artist.split(',').map((p) => p.trim()).filter(Boolean)) {
        if (part.toLowerCase() === query.toLowerCase()) continue
        counts.set(part, (counts.get(part) || 0) + 1)
      }
    }
    return [...counts.entries()]
      .filter(([name, n]) => name.includes(' ') || n >= 3)
      .sort((a, b) => {
        const qa = a[0].toLowerCase().includes(query.toLowerCase()) ? 1 : 0
        const qb = b[0].toLowerCase().includes(query.toLowerCase()) ? 1 : 0
        return qb - qa || b[1] - a[1]
      })
      .slice(0, 5)
      .map(([name]) => name)
  }, [tracks, query, settledQuery, nonce])

  const searching = !!query && (loading || settledQuery !== `${query}:${nonce}`)

  const submit = (value: string) => {
    setInput(value)
    setQuery(value.trim())
    if (value.trim()) pushSearch(value)
  }

  return (
    <PageShell>
      <div className="px-5 pt-2 md:px-8">
        <p className="eyebrow">Search</p>
        <h1 className="mt-3 font-display text-[40px] font-semibold leading-none text-cream md:text-[56px]">
          What are you <em className="text-cobalt-bright">feeling?</em>
        </h1>

        <form
          className="mt-7 flex max-w-2xl items-center gap-3 rounded-full border border-line bg-panel px-5 py-1.5 transition focus-within:border-cobalt-bright"
          onSubmit={(e) => {
            e.preventDefault()
            submit(input)
          }}
        >
          <SearchIcon size={20} className="flex-none text-fog" />
          <input
            id="vibeify-search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Songs, artists, albums…"
            className="min-h-[48px] min-w-0 flex-1 bg-transparent text-[16px] text-cream outline-none placeholder:text-fog/70"
            aria-label="Search music"
            autoComplete="off"
          />
          {input && (
            <button
              type="button"
              className="icon-btn h-10 w-10"
              aria-label="Clear search"
              onClick={() => submit('')}
            >
              <X size={18} />
            </button>
          )}
        </form>

        {suggestions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => submit(s)}
                className="flex min-h-[44px] items-center gap-2.5 rounded-full border border-line bg-panel py-1.5 pl-1.5 pr-4 text-[13px] font-semibold text-silver transition hover:border-cobalt-bright hover:text-cream"
              >
                <ArtistAvatar name={s} className="h-8 w-8" />
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {!query && (
        <div className="px-5 md:px-8">
          {history.length > 0 && (
            <div className="mt-9">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[24px] font-semibold text-cream">Recent searches</h2>
                <button
                  onClick={clearHistory}
                  className="flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold text-fog transition hover:text-cream"
                >
                  <Trash2 size={15} /> Clear history
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {history.map((h) => (
                  <button
                    key={h}
                    onClick={() => submit(h)}
                    className="flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-panel px-4 text-[13px] font-semibold text-cream transition hover:border-cobalt-bright"
                  >
                    <Clock size={14} className="text-fog" /> {h}
                  </button>
                ))}
              </div>
            </div>
          )}
          <h2 className="mt-10 font-display text-[24px] font-semibold text-cream">Browse moods</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {['romantic', 'party', 'punjabi', 'bollywood', 'chill', 'workout', 'sad', 'indie'].map((slug) => (
              <MoodCard key={slug} slug={slug} title={COLLECTIONS[slug].title} blurb={COLLECTIONS[slug].blurb} />
            ))}
          </div>
        </div>
      )}

      {query && (
        <div className="mt-8">
          <div className="flex gap-2 px-5 md:px-8" role="tablist" aria-label="Search results">
            {(['songs', 'albums', 'artists'] as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`min-h-[44px] rounded-full px-5 text-sm font-bold capitalize transition ${
                  tab === t
                    ? 'bg-cream text-ink'
                    : 'border border-line bg-panel text-fog hover:text-cream'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <p className="mt-4 px-5 text-sm text-fog md:px-8">
            {searching
              ? `Searching for “${query}”…`
              : `Results for “${query}” — ${tracks.length} songs`}
          </p>

          <div className="mt-4 px-2 md:px-5">
            {searching ? (
              <div className="space-y-2 px-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="skeleton h-16 rounded-xl" />
                ))}
              </div>
            ) : error ? (
              <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
            ) : !tracks.length ? (
              <EmptyState title="No results found" hint="Check the spelling or try another search." />
            ) : tab === 'songs' ? (
              tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} index={i} />)
            ) : tab === 'albums' ? (
              <div className="flex flex-wrap gap-4 px-3">
                {albums.map((a) => (
                  <AlbumCard key={a.key} album={a} />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-4 px-3">
                {artists.map((a) => (
                  <ArtistCard key={a.name} artist={a} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </PageShell>
  )
}
