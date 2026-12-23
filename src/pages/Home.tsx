import { Play, Shuffle, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlbumCard, ArtistCard, MoodCard } from '../components/cards/CollectionCards'
import { TrackCard } from '../components/cards/TrackCard'
import { CardSkeletons, ErrorState, PageShell, RowScroller, Section } from '../components/common/ui'
import { useTracks } from '../hooks/useTracks'
import { COLLECTIONS, englishHits, searchRich } from '../services/api/saavn'
import { useLibrary } from '../store/library'
import { usePlayer } from '../store/player'
import type { Track } from '../types'
import { deriveAlbums, deriveArtists, preferFullLength } from '../utils/format'

function TrackSection({
  eyebrow, title, query, slug,
}: {
  eyebrow: string
  title: string
  query: string
  slug: string
}) {
  const { tracks: raw, loading, error, retry } = useTracks(query)
  const tracks = preferFullLength(raw)
  return (
    <Section eyebrow={eyebrow} title={title} to={`/collection/${slug}`}>
      {loading ? (
        <CardSkeletons />
      ) : error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <RowScroller>
          {tracks.slice(0, 14).map((t) => (
            <TrackCard key={t.id} track={t} queue={tracks} />
          ))}
        </RowScroller>
      )}
    </Section>
  )
}

function EnglishSection() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    englishHits()
      .then((t) => setTracks(preferFullLength(t, 8)))
      .catch(() => setTracks([]))
      .finally(() => setLoading(false))
  }, [])
  if (!loading && !tracks.length) return null
  return (
    <Section eyebrow="Global" title="English Hits" to="/collection/english">
      {loading ? (
        <CardSkeletons />
      ) : (
        <RowScroller>
          {tracks.map((t) => (
            <TrackCard key={t.id} track={t} queue={tracks} />
          ))}
        </RowScroller>
      )}
    </Section>
  )
}

export default function Home() {
  const trending = useTracks(COLLECTIONS.trending.query, 18)
  const recent = useLibrary((s) => s.recent)
  const liked = useLibrary((s) => s.liked)
  const player = usePlayer()
  const [daily, setDaily] = useState<Track[]>([])

  useEffect(() => {
    const seed = new Date().getDate()
    const queries = ['arijit singh', 'punjabi hits', 'romantic hindi songs', 'bollywood hits', 'indie hindi']
    searchRich(queries[seed % queries.length], 14)
      .then((t) => setDaily(preferFullLength(t)))
      .catch(() => setDaily([]))
  }, [])

  const trendingTracks = preferFullLength(trending.tracks)
  const hero = trendingTracks[0]
  const albums = deriveAlbums(trendingTracks).slice(0, 12)
  const artists = deriveArtists([...trendingTracks, ...daily]).slice(0, 12)
  const recommended = liked.length ? daily : trendingTracks.slice(6, 20)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <PageShell>
      {/* Hero */}
      <div className="relative mx-5 overflow-hidden rounded-[28px] border border-line bg-panel md:mx-8">
        {hero?.artwork && (
          <img
            src={hero.artwork}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
        <div className="relative px-6 py-10 md:px-12 md:py-16">
          <p className="eyebrow">{greeting} · VIBEIFY</p>
          <h1 className="mt-4 max-w-2xl font-display text-[44px] font-semibold leading-[1.02] text-cream md:text-[72px]">
            Feel the <em className="text-cobalt-bright">music.</em>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-silver">
            Music has a new feeling. Trending, romantic, Punjabi and everything
            in between — in up to 320 kbps.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              className="btn-primary flex min-h-[52px] items-center gap-2.5 rounded-full px-7 text-sm font-bold"
              onClick={() => trendingTracks.length && void player.playQueue(trendingTracks)}
            >
              <Play size={18} className="fill-current" /> Play trending
            </button>
            <button
              className="flex min-h-[52px] items-center gap-2.5 rounded-full border border-cream/25 bg-ink/40 px-7 text-sm font-bold text-cream backdrop-blur transition hover:bg-ink/70"
              onClick={() =>
                trendingTracks.length &&
                void player.playQueue(trendingTracks, Math.floor(Math.random() * trendingTracks.length), true)
              }
            >
              <Shuffle size={17} /> Shuffle play
            </button>
            <Link
              to="/vibe"
              className="btn-cobalt flex min-h-[52px] items-center gap-2.5 rounded-full px-7 text-sm font-bold"
            >
              <Sparkles size={17} /> Discover your vibe
            </Link>
          </div>
          {hero && (
            <p className="mt-6 text-[12px] uppercase tracking-[0.22em] text-fog">
              Now trending · {hero.title}
            </p>
          )}
        </div>
      </div>

      {recent.length > 0 && (
        <Section eyebrow="Jump back in" title="Recently Played" to="/library">
          <RowScroller>
            {recent.slice(0, 14).map((t) => (
              <TrackCard key={t.id} track={t} queue={recent} />
            ))}
          </RowScroller>
        </Section>
      )}

      <Section eyebrow="Charts" title="Trending Music" to="/collection/trending">
        {trending.loading ? (
          <CardSkeletons />
        ) : trending.error ? (
          <ErrorState message={trending.error} onRetry={trending.retry} />
        ) : (
          <RowScroller>
            {trendingTracks.slice(0, 14).map((t) => (
              <TrackCard key={t.id} track={t} queue={trendingTracks} />
            ))}
          </RowScroller>
        )}
      </Section>

      <Section eyebrow="Discover your vibe" title="Featured Moods" to="/vibe">
        <div className="grid grid-cols-2 gap-3 px-5 md:grid-cols-4 md:px-8">
          {['romantic', 'party', 'chill', 'late-night'].map((slug) => (
            <MoodCard key={slug} slug={slug} title={COLLECTIONS[slug].title} blurb={COLLECTIONS[slug].blurb} />
          ))}
        </div>
      </Section>

      <TrackSection eyebrow="Fresh" title="New Releases" query={COLLECTIONS['new-releases'].query} slug="new-releases" />

      {albums.length > 0 && (
        <Section eyebrow="Collections" title="Popular Albums">
          <RowScroller>
            {albums.map((a) => (
              <AlbumCard key={a.key} album={a} />
            ))}
          </RowScroller>
        </Section>
      )}

      {artists.length > 0 && (
        <Section eyebrow="Voices" title="Popular Artists">
          <RowScroller>
            {artists.map((a) => (
              <ArtistCard key={a.name} artist={a} />
            ))}
          </RowScroller>
        </Section>
      )}

      {recommended.length > 0 && (
        <Section eyebrow="For you" title="Recommended Tracks">
          <RowScroller>
            {recommended.slice(0, 14).map((t) => (
              <TrackCard key={t.id} track={t} queue={recommended} />
            ))}
          </RowScroller>
        </Section>
      )}

      <TrackSection eyebrow="Genres" title="Punjabi Hits" query={COLLECTIONS.punjabi.query} slug="punjabi" />
      <TrackSection eyebrow="Genres" title="Romantic Vibes" query={COLLECTIONS.romantic.query} slug="romantic" />
      <EnglishSection />

      {daily.length > 0 && (
        <Section eyebrow="Daily discovery" title="Today's Mix">
          <RowScroller>
            {daily.slice(0, 14).map((t) => (
              <TrackCard key={t.id} track={t} queue={daily} />
            ))}
          </RowScroller>
        </Section>
      )}
    </PageShell>
  )
}
