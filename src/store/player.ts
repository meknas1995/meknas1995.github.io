import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RepeatMode, Track } from '../types'
import { getStreamUrl } from '../services/api/saavn'
import { engine } from '../services/audio/engine'
import { useLibrary } from './library'
import { useUi } from './ui'

interface PlayerState {
  queue: Track[]
  index: number
  current: Track | null
  playing: boolean
  buffering: boolean
  progress: number
  duration: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeat: RepeatMode
  expanded: boolean
  queueOpen: boolean
  sleepEndsAt: number | null
  history: Track[]
  playQueue: (tracks: Track[], startIndex?: number, shuffle?: boolean) => Promise<void>
  playTrack: (track: Track, queue?: Track[]) => Promise<void>
  toggle: () => Promise<void>
  next: (auto?: boolean) => Promise<void>
  prev: () => Promise<void>
  seek: (seconds: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  addToQueue: (t: Track) => void
  playNext: (t: Track) => void
  removeFromQueue: (i: number) => void
  reorderQueue: (from: number, to: number) => void
  jumpTo: (i: number) => Promise<void>
  setExpanded: (v: boolean) => void
  setQueueOpen: (v: boolean) => void
  setSleepTimer: (minutes: number | null) => void
}

let loadSeq = 0
let sleepTimer: ReturnType<typeof setInterval> | null = null

async function loadAndPlay(track: Track, retried = false): Promise<void> {
  const seq = ++loadSeq
  usePlayer.setState({ current: track, buffering: true, progress: 0, duration: track.duration || 0 })
  try {
    const url = await getStreamUrl(track.id, retried)
    if (seq !== loadSeq) return
    engine.load(url)
    engine.setVolume(usePlayer.getState().volume)
    engine.setMuted(usePlayer.getState().muted)
    await engine.play()
    if (seq !== loadSeq) return
    usePlayer.setState({ playing: true, buffering: false })
    useLibrary.getState().pushRecent(track)
    updateMediaSession(track)
  } catch {
    if (seq !== loadSeq) return
    if (!retried) return loadAndPlay(track, true) // expired stream: refetch once
    usePlayer.setState({ playing: false, buffering: false })
    useUi.getState().toast('Could not play this track. Try another.')
  }
}

function updateMediaSession(track: Track) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: 'VIBEIFY',
    artwork: track.artwork ? [{ src: track.artwork, sizes: '500x500', type: 'image/jpeg' }] : [],
  })
  const s = usePlayer.getState()
  navigator.mediaSession.setActionHandler('play', () => void s.toggle())
  navigator.mediaSession.setActionHandler('pause', () => void s.toggle())
  navigator.mediaSession.setActionHandler('nexttrack', () => void s.next())
  navigator.mediaSession.setActionHandler('previoustrack', () => void s.prev())
  navigator.mediaSession.setActionHandler('seekto', (e) => {
    if (e.seekTime != null) s.seek(e.seekTime)
  })
}

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      queue: [],
      index: -1,
      current: null,
      playing: false,
      buffering: false,
      progress: 0,
      duration: 0,
      volume: 0.9,
      muted: false,
      shuffle: false,
      repeat: 'off',
      expanded: false,
      queueOpen: false,
      sleepEndsAt: null,
      history: [],

      playQueue: async (tracks, startIndex = 0, shuffle = false) => {
        if (!tracks.length) return
        const queue = shuffle
          ? [tracks[startIndex], ...tracks.filter((_, i) => i !== startIndex).sort(() => Math.random() - 0.5)]
          : tracks
        const index = shuffle ? 0 : startIndex
        set({ queue, index, history: [], shuffle: shuffle || get().shuffle })
        await loadAndPlay(queue[index])
      },

      playTrack: async (track, queue) => {
        const q = queue && queue.length ? queue : [track]
        const index = Math.max(0, q.findIndex((t) => t.id === track.id))
        set({ queue: q, index, history: [] })
        await loadAndPlay(q[index])
      },

      toggle: async () => {
        const { current, playing } = get()
        if (!current) return
        if (playing) {
          engine.pause()
          set({ playing: false })
        } else {
          try {
            if (!engine.audio.src) await loadAndPlay(current)
            else {
              await engine.play()
              set({ playing: true })
            }
          } catch {
            await loadAndPlay(current, true)
          }
        }
      },

      next: async (auto = false) => {
        const { queue, index, shuffle, repeat, current, history } = get()
        if (!queue.length) return
        if (auto && repeat === 'one' && current) {
          engine.seek(0)
          await engine.play().catch(() => loadAndPlay(current, true))
          set({ playing: true })
          return
        }
        let nextIndex: number
        if (shuffle && queue.length > 1) {
          do {
            nextIndex = Math.floor(Math.random() * queue.length)
          } while (nextIndex === index)
        } else {
          nextIndex = index + 1
        }
        if (nextIndex >= queue.length) {
          if (repeat === 'all' || !auto) nextIndex = 0
          else {
            set({ playing: false })
            return
          }
        }
        if (current) set({ history: [...history.slice(-30), current] })
        set({ index: nextIndex })
        await loadAndPlay(queue[nextIndex])
      },

      prev: async () => {
        const { queue, index, history, progress } = get()
        if (progress > 3) {
          engine.seek(0)
          set({ progress: 0 })
          return
        }
        const previous = history[history.length - 1]
        if (previous) {
          set({ history: history.slice(0, -1) })
          const qi = queue.findIndex((t) => t.id === previous.id)
          if (qi >= 0) set({ index: qi })
          await loadAndPlay(previous)
          return
        }
        const prevIndex = index - 1 < 0 ? queue.length - 1 : index - 1
        if (queue[prevIndex]) {
          set({ index: prevIndex })
          await loadAndPlay(queue[prevIndex])
        }
      },

      seek: (seconds) => {
        engine.seek(seconds)
        set({ progress: seconds })
      },
      setVolume: (v) => {
        engine.setVolume(v)
        set({ volume: v, muted: v === 0 ? get().muted : false })
        if (v > 0) engine.setMuted(false)
      },
      toggleMute: () => {
        const muted = !get().muted
        engine.setMuted(muted)
        set({ muted })
      },
      toggleShuffle: () => {
        const shuffle = !get().shuffle
        set({ shuffle })
        useUi.getState().toast(shuffle ? 'Shuffle on' : 'Shuffle off')
      },
      cycleRepeat: () => {
        const order: RepeatMode[] = ['off', 'all', 'one']
        const repeat = order[(order.indexOf(get().repeat) + 1) % 3]
        set({ repeat })
        useUi.getState().toast(
          repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat all' : 'Repeat one',
        )
      },
      addToQueue: (t) => {
        set((s) => ({ queue: [...s.queue, t] }))
        useUi.getState().toast('Added to queue')
      },
      playNext: (t) => {
        set((s) => {
          const queue = [...s.queue]
          queue.splice(s.index + 1, 0, t)
          return { queue }
        })
        useUi.getState().toast('Playing next')
      },
      removeFromQueue: (i) =>
        set((s) => ({
          queue: s.queue.filter((_, x) => x !== i),
          index: i < s.index ? s.index - 1 : s.index,
        })),
      reorderQueue: (from, to) =>
        set((s) => {
          const queue = [...s.queue]
          const [moved] = queue.splice(from, 1)
          queue.splice(to, 0, moved)
          let index = s.index
          if (from === index) index = to
          else if (from < index && to >= index) index -= 1
          else if (from > index && to <= index) index += 1
          return { queue, index }
        }),
      jumpTo: async (i) => {
        const { queue, current, history } = get()
        if (!queue[i]) return
        if (current) set({ history: [...history.slice(-30), current] })
        set({ index: i })
        await loadAndPlay(queue[i])
      },
      setExpanded: (v) => set({ expanded: v }),
      setQueueOpen: (v) => set({ queueOpen: v }),
      setSleepTimer: (minutes) => {
        if (sleepTimer) clearInterval(sleepTimer)
        if (!minutes) {
          set({ sleepEndsAt: null })
          useUi.getState().toast('Sleep timer off')
          return
        }
        const ends = Date.now() + minutes * 60 * 1000
        set({ sleepEndsAt: ends })
        useUi.getState().toast(`Sleep timer: ${minutes} min`)
        sleepTimer = setInterval(() => {
          if (Date.now() >= ends) {
            if (sleepTimer) clearInterval(sleepTimer)
            engine.pause()
            usePlayer.setState({ playing: false, sleepEndsAt: null })
            useUi.getState().toast('Sleep timer ended')
          }
        }, 1000)
      },
    }),
    {
      name: 'vibeify-player',
      partialize: (s) => ({
        volume: s.volume,
        shuffle: s.shuffle,
        repeat: s.repeat,
        current: s.current,
        queue: s.queue,
        index: s.index,
      }) as PlayerState,
    },
  ),
)

// Wire audio element events into the store (once).
engine.audio.addEventListener('timeupdate', () => {
  usePlayer.setState({ progress: engine.audio.currentTime })
})
engine.audio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(engine.audio.duration)) {
    usePlayer.setState({ duration: engine.audio.duration })
  }
})
engine.audio.addEventListener('waiting', () => usePlayer.setState({ buffering: true }))
engine.audio.addEventListener('playing', () =>
  usePlayer.setState({ buffering: false, playing: true }),
)
engine.audio.addEventListener('pause', () => usePlayer.setState({ playing: false }))
engine.audio.addEventListener('ended', () => void usePlayer.getState().next(true))
engine.audio.addEventListener('error', () => {
  const { current, playing } = usePlayer.getState()
  if (current && playing) void loadAndPlay(current, true)
})
