import { Check, ListMusic, Pencil, Play, Shuffle, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { TrackRow } from '../components/cards/TrackCard'
import { EmptyState, PageShell } from '../components/common/ui'
import { useLibrary } from '../store/library'
import { usePlayer } from '../store/player'
import { useUi } from '../store/ui'
import { fmtTime } from '../utils/format'

export default function PlaylistPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const playlist = useLibrary((s) => s.playlists.find((p) => p.id === id))
  const library = useLibrary()
  const player = usePlayer()
  const toast = useUi((s) => s.toast)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const dragFrom = useRef<number | null>(null)

  if (!playlist) {
    return (
      <PageShell>
        <div className="px-5 pt-6 md:px-8">
          <EmptyState title="Playlist not found" hint="It may have been deleted." />
          <Link to="/library" className="btn-cobalt mt-5 inline-flex min-h-[48px] items-center rounded-full px-6 text-sm font-bold">
            Back to library
          </Link>
        </div>
      </PageShell>
    )
  }

  const covers = [...new Set(playlist.tracks.map((t) => t.artwork).filter(Boolean))].slice(0, 4)
  const total = playlist.tracks.reduce((sum, t) => sum + (t.duration || 0), 0)

  return (
    <PageShell>
      <div className="flex flex-col gap-6 px-5 pt-2 sm:flex-row sm:items-end md:px-8">
        <div className="grid aspect-square w-52 flex-none grid-cols-2 overflow-hidden rounded-[24px] bg-panel shadow-2xl shadow-black/60 md:w-64">
          {covers.length ? (
            covers.map((c) => <img key={c} src={c} alt="" className="h-full w-full object-cover" />)
          ) : (
            <span className="col-span-2 grid place-items-center text-fog">
              <ListMusic size={56} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Playlist</p>
          {editing ? (
            <form
              className="mt-3 space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                library.renamePlaylist(playlist.id, name, desc)
                setEditing(false)
                toast('Playlist updated')
              }}
            >
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full max-w-md rounded-xl border border-line bg-panel px-4 py-3 text-lg font-semibold text-cream outline-none focus:border-cobalt-bright"
                aria-label="Playlist name"
              />
              <input
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Description"
                className="w-full max-w-md rounded-xl border border-line bg-panel px-4 py-3 text-sm text-cream outline-none focus:border-cobalt-bright"
                aria-label="Playlist description"
              />
              <button type="submit" className="btn-primary flex min-h-[48px] items-center gap-2 rounded-full px-6 text-sm font-bold">
                <Check size={16} /> Save
              </button>
            </form>
          ) : (
            <>
              <h1 className="mt-2 font-display text-[42px] font-semibold leading-[1.05] text-cream md:text-[60px]">
                {playlist.name}
              </h1>
              {playlist.description && (
                <p className="mt-3 max-w-lg text-[15px] text-fog">{playlist.description}</p>
              )}
              <p className="mt-2 text-[13px] text-fog">
                {playlist.tracks.length} {playlist.tracks.length === 1 ? 'song' : 'songs'}
                {total > 0 && ` · ${fmtTime(total)}`}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  className="btn-primary flex min-h-[50px] items-center gap-2.5 rounded-full px-7 text-sm font-bold disabled:opacity-50"
                  disabled={!playlist.tracks.length}
                  onClick={() => void player.playQueue(playlist.tracks)}
                >
                  <Play size={18} className="fill-current" /> Play
                </button>
                <button
                  className="flex min-h-[50px] items-center gap-2.5 rounded-full border border-line bg-panel px-7 text-sm font-bold text-cream transition hover:border-cobalt-bright disabled:opacity-50"
                  disabled={!playlist.tracks.length}
                  onClick={() =>
                    void player.playQueue(
                      playlist.tracks,
                      Math.floor(Math.random() * playlist.tracks.length),
                      true,
                    )
                  }
                >
                  <Shuffle size={17} /> Shuffle
                </button>
                <button
                  className="icon-btn h-[50px] w-[50px] border border-line bg-panel"
                  aria-label="Edit playlist"
                  onClick={() => {
                    setName(playlist.name)
                    setDesc(playlist.description)
                    setEditing(true)
                  }}
                >
                  <Pencil size={18} />
                </button>
                <button
                  className="icon-btn h-[50px] w-[50px] border border-line bg-panel"
                  aria-label="Delete playlist"
                  onClick={() => {
                    library.deletePlaylist(playlist.id)
                    toast('Playlist deleted')
                    navigate('/library')
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-8 px-2 md:px-5">
        {!playlist.tracks.length ? (
          <EmptyState
            title="This playlist is empty"
            hint="Use the + button on any song to add it here."
          />
        ) : (
          playlist.tracks.map((t, i) => (
            <div
              key={`${t.id}-${i}`}
              draggable
              onDragStart={() => { dragFrom.current = i }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragFrom.current != null && dragFrom.current !== i) {
                  library.reorderPlaylist(playlist.id, dragFrom.current, i)
                }
                dragFrom.current = null
              }}
              className="cursor-grab active:cursor-grabbing"
              title="Drag to reorder"
            >
              <TrackRow
                track={t}
                queue={playlist.tracks}
                index={i}
                onRemove={() => {
                  library.removeFromPlaylist(playlist.id, t.id)
                  toast('Removed from playlist')
                }}
              />
            </div>
          ))
        )}
      </div>
    </PageShell>
  )
}
