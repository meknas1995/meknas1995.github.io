import { Check, Play, Plus, Shuffle } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { AlbumCard } from '../components/cards/CollectionCards'
import { TrackRow } from '../components/cards/TrackCard'
import { ErrorState, PageShell, RowScroller, Section } from '../components/common/ui'
import { useTracks } from '../hooks/useTracks'
import { useLibrary } from '../store/library'
import { usePlayer } from '../store/player'
import { useUi } from '../store/ui'
import { deriveAlbums } from '../utils/format'

export default function ArtistPage() {
  const { name = '' } = useParams()
  const decoded = decodeURIComponent(name)
  const { tracks, loading, error, retry } = useTracks(decoded, 18)
  const player = usePlayer()
  const library = useLibrary()
  const toast = useUi((s) => s.toast)
  const following = library.followedArtists.includes(decoded)
  const albums = deriveAlbums(tracks)
  const artwork = tracks[0]?.artwork

  return (
    <PageShell>
      <div className="relative mx-5 overflow-hidden rounded-[28px] border border-line bg-panel md:mx-8">
        {artwork && (
          <img src={artwork} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
        <div className="relative px-6 pb-8 pt-24 md:px-10 md:pt-36">
          <p className="eyebrow">Artist</p>
          <h1 className="mt-2 font-display text-[44px] font-semibold leading-none text-cream md:text-[72px]">
            {decoded}
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              className="btn-primary flex min-h-[50px] items-center gap-2.5 rounded-full px-7 text-sm font-bold disabled:opacity-50"
              disabled={!tracks.length}
              onClick={() => void player.playQueue(tracks)}
            >
              <Play size={18} className="fill-current" /> Play popular
            </button>
            <button
              className="flex min-h-[50px] items-center gap-2.5 rounded-full border border-cream/25 bg-ink/40 px-7 text-sm font-bold text-cream backdrop-blur transition hover:bg-ink/70 disabled:opacity-50"
              disabled={!tracks.length}
              onClick={() => void player.playQueue(tracks, Math.floor(Math.random() * tracks.length), true)}
            >
              <Shuffle size={17} /> Shuffle
            </button>
            <button
              className={`flex min-h-[50px] items-center gap-2.5 rounded-full px-7 text-sm font-bold transition ${
                following ? 'bg-cobalt text-cream' : 'border border-cream/25 bg-ink/40 text-cream backdrop-blur hover:bg-ink/70'
              }`}
              aria-pressed={following}
              onClick={() =>
                toast(library.toggleFollow(decoded) ? `Following ${decoded}` : `Unfollowed ${decoded}`)
              }
            >
              {following ? <Check size={17} /> : <Plus size={17} />}
              {following ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </div>

      <Section eyebrow="Essential" title="Popular Tracks">
        <div className="px-2 md:px-5">
          {loading ? (
            <div className="space-y-2 px-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton h-16 rounded-xl" />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={retry} />
          ) : (
            tracks.slice(0, 12).map((t, i) => (
              <TrackRow key={t.id} track={t} queue={tracks} index={i} />
            ))
          )}
        </div>
      </Section>

      {albums.length > 0 && (
        <Section eyebrow="Discography" title="Albums & Singles">
          <RowScroller>
            {albums.map((a) => (
              <AlbumCard key={a.key} album={a} />
            ))}
          </RowScroller>
        </Section>
      )}
    </PageShell>
  )
}
