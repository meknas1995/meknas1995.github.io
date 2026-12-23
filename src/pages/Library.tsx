import { Heart, ListMusic, Play, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AlbumCard } from '../components/cards/CollectionCards'
import { TrackRow } from '../components/cards/TrackCard'
import { ArtistAvatar } from '../components/common/ArtistAvatar'
import { EmptyState, PageShell, RowScroller, Section } from '../components/common/ui'
import { useLibrary } from '../store/library'
import { usePlayer } from '../store/player'
import { useUi } from '../store/ui'

export default function Library() {
  const library = useLibrary()
  const player = usePlayer()
  const setCreateOpen = useUi((s) => s.setCreatePlaylistOpen)
  const toast = useUi((s) => s.toast)

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-2 md:px-8">
        <div>
          <p className="eyebrow">Your Library</p>
          <h1 className="mt-3 font-display text-[40px] font-semibold leading-none text-cream md:text-[56px]">
            Made by <em className="text-cobalt-bright">you.</em>
          </h1>
        </div>
        <button
          className="btn-cobalt flex min-h-[50px] items-center gap-2.5 rounded-full px-6 text-sm font-bold"
          onClick={() => setCreateOpen(true)}
        >
          <Plus size={17} /> New playlist
        </button>
      </div>

      <Section eyebrow="Playlists" title="My Playlists">
        {library.playlists.length ? (
          <div className="grid grid-cols-2 gap-4 px-5 sm:grid-cols-3 md:px-8 lg:grid-cols-4">
            {library.playlists.map((p) => (
              <Link key={p.id} to={`/playlist/${p.id}`} className="group">
                <div className="card-art grid aspect-square grid-cols-2 overflow-hidden rounded-2xl bg-panel">
                  {p.tracks.length ? (
                    [...new Set(p.tracks.map((t) => t.artwork).filter(Boolean))]
                      .slice(0, 4)
                      .map((c) => <img key={c} src={c} alt="" loading="lazy" className="h-full w-full object-cover" />)
                  ) : (
                    <span className="col-span-2 grid place-items-center text-fog">
                      <ListMusic size={40} />
                    </span>
                  )}
                </div>
                <p className="mt-3 truncate text-[14px] font-semibold text-cream">{p.name}</p>
                <p className="text-[13px] text-fog">
                  {p.tracks.length} {p.tracks.length === 1 ? 'song' : 'songs'}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No playlists yet" hint="Tap New playlist and start building your sound." />
        )}
      </Section>

      <Section eyebrow="Favorites" title="Liked Songs">
        {library.liked.length ? (
          <>
            <div className="mb-3 px-5 md:px-8">
              <button
                className="btn-primary flex min-h-[48px] items-center gap-2.5 rounded-full px-6 text-sm font-bold"
                onClick={() => void player.playQueue(library.liked)}
              >
                <Play size={17} className="fill-current" /> Play liked
              </button>
            </div>
            <div className="px-2 md:px-5">
              {library.liked.map((t, i) => (
                <TrackRow key={t.id} track={t} queue={library.liked} index={i} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState title="Nothing liked yet" hint="Tap the heart on any song and it will live here." />
        )}
      </Section>

      {library.savedAlbums.length > 0 && (
        <Section eyebrow="Saved" title="Saved Albums">
          <RowScroller>
            {library.savedAlbums.map((a) => (
              <AlbumCard key={a.key} album={a} />
            ))}
          </RowScroller>
        </Section>
      )}

      {library.followedArtists.length > 0 && (
        <Section eyebrow="Following" title="Followed Artists">
          <div className="flex flex-wrap gap-2 px-5 md:px-8">
            {library.followedArtists.map((name) => (
              <Link
                key={name}
                to={`/artist/${encodeURIComponent(name)}`}
                className="flex min-h-[52px] items-center gap-3 rounded-full border border-line bg-panel py-1.5 pl-1.5 pr-5 text-sm font-semibold text-cream transition hover:border-cobalt-bright"
              >
                <ArtistAvatar name={name} className="h-10 w-10" />
                {name}
              </Link>
            ))}
          </div>
        </Section>
      )}

      <Section eyebrow="History" title="Recently Played">
        {library.recent.length ? (
          <>
            <div className="mb-3 px-5 md:px-8">
              <button
                className="flex min-h-[44px] items-center gap-2 text-[13px] font-semibold text-fog transition hover:text-cream"
                onClick={() => {
                  library.clearRecent()
                  toast('Listening history cleared')
                }}
              >
                <Trash2 size={15} /> Clear listening history
              </button>
            </div>
            <div className="px-2 md:px-5">
              {library.recent.map((t, i) => (
                <TrackRow key={`${t.id}-${i}`} track={t} queue={library.recent} index={i} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState title="No history yet" hint="Songs you play will show up here." />
        )}
      </Section>

      <p className="mt-10 flex items-center gap-2 px-5 text-[13px] text-fog md:px-8">
        <Heart size={14} className="fill-current text-cobalt-bright" />
        Your library is saved on this device and survives refresh.
      </p>
    </PageShell>
  )
}
