import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RepeatMode, Track } from '../types'
import { getStreamUrl } from '../services/api/saavn'
import { engine } from '../services/audio/engine'
import { useLibrary } from './library'
import { useSettings } from './settings'
import { useStats } from './stats'
import { useUi } from './ui'
import { radioFromArtist, radioFromTrack, similarTracks } from '../services/radio'
import { prefetchLyrics } from '../services/lyrics'
import { cleanTitle, creditLine, leadArtist } from '../utils/format'

interface PlayerState {
  queue: Track[]
  index: number
  current: Track | null
  playing: boolean
  buffering: boolean
  progress: number
  duration: number
  /** Persisted playback position of `current`, restored after reload. */
  resumeAt: number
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
  setSpeed: (rate: number) => void
  startRadio: (seed: Track) => Promise<void>
  startArtistRadio: (name: string) => Promise<void>
  clearQueue: () => void
  saveQueueAsPlaylist: () => void
}

let loadSeq = 0
let sleepTimer: ReturnType<typeof setInterval> | null = null
let autoplayFetching = false

// --- Crossfade (volume ramp; single audio element, so fade out -> switch
// -> fade in rather than overlapping two streams) ---
let fadeTimer: ReturnType<typeof setInterval> | null = null
function cancelFade() {
  if (fadeTimer) clearInterval(fadeTimer)
  fadeTimer = null
}
function rampVolume(to: number, ms: number): Promise<void> {
  cancelFade()
  if (ms <= 0) {
    engine.setVolume(to)
    return Promise.resolve()
  }
  const from = engine.audio.volume
  const started = performance.now()
  return new Promise((resolve) => {
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - started) / ms)
      engine.setVolume(from + (to - from) * p)
      if (p >= 1) {
        cancelFade()
        resolve()
      }
    }, 40)
  })
}
// True while a new track's stream is loading; timeupdate from the previous
// track must not paint a stale seek position onto the new one.
let loadInFlight = false

function waitForMetadata(): Promise<void> {
  if (engine.audio.readyState >= 1) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      engine.audio.removeEventListener('loadedmetadata', done)
      engine.audio.removeEventListener('canplay', done)
      resolve()
    }
    engine.audio.addEventListener('loadedmetadata', done)
    engine.audio.addEventListener('canplay', done)
    setTimeout(done, 4000) // never block playback on metadata
  })
}

async function loadAndPlay(track: Track, retried = false, startAt = 0): Promise<void> {
  const seq = ++loadSeq
  const crossfade = useSettings.getState().crossfadeSec
  // Fade the outgoing track down before switching (not on resume/retry).
  if (crossfade > 0 && !retried && startAt === 0 && engine.audio.src && !engine.audio.paused) {
    await rampVolume(0, crossfade * 450)
    if (seq !== loadSeq) return
  } else {
    cancelFade()
  }
  loadInFlight = true
  engine.pause() // stop the old track painting progress onto the new one
  usePlayer.setState({
    current: track,
    buffering: true,
    playing: false,
    progress: startAt,
    resumeAt: startAt,
    duration: track.duration || 0,
  })
  // Warm the lyrics cache in the background (this track + next in queue)
  // so opening the lyrics panel is instant, even mid-song.
  prefetchLyrics(track)
  const { queue, index } = usePlayer.getState()
  if (queue[index]?.id === track.id) prefetchLyrics(queue[index + 1])
  try {
    const url = await getStreamUrl(track.id, retried)
    if (seq !== loadSeq) return
    engine.load(url)
    engine.setRate(useSettings.getState().speed)
    engine.setVolume(crossfade > 0 && !retried ? 0 : usePlayer.getState().volume)
    engine.setMuted(usePlayer.getState().muted)
    if (startAt > 0) {
      await waitForMetadata()
      if (seq !== loadSeq) return
      engine.seek(startAt)
    }
    await engine.play()
    if (seq !== loadSeq) return
    loadInFlight = false
    usePlayer.setState({ playing: true, buffering: false, progress: engine.audio.currentTime })
    if (crossfade > 0 && !retried) {
      void rampVolume(usePlayer.getState().volume, crossfade * 450)
    }
    useLibrary.getState().pushRecent(track)
    useStats.getState().recordPlay(track)
    updateMediaSession(track)
  } catch {
    if (seq !== loadSeq) return
    loadInFlight = false
    if (!retried) return loadAndPlay(track, true, startAt) // expired stream: refetch once
    usePlayer.setState({ playing: false, buffering: false })
    useUi.getState().toast('Could not play this track. Try another.')
  }
}

function updateMediaSession(track: Track) {
  if (!('mediaSession' in navigator)) return
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: creditLine(track),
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
      resumeAt: 0,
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
        const { current, playing, resumeAt, progress } = get()
        if (!current) return
        if (playing) {
          engine.pause()
          set({ playing: false, resumeAt: engine.audio.currentTime, progress: engine.audio.currentTime })
        } else {
          try {
            if (!engine.audio.src) {
              // First play after a reload: seek back to the saved position.
              const startAt = Math.max(resumeAt, progress)
              const dur = current.duration || get().duration
              await loadAndPlay(current, false, dur && startAt >= dur - 2 ? 0 : startAt)
            } else {
              await engine.play()
              set({ playing: true })
            }
          } catch {
            await loadAndPlay(current, true, Math.max(resumeAt, progress))
          }
        }
      },

      next: async (auto = false) => {
        const { queue, index, shuffle, repeat, current, history } = get()
        if (!queue.length) return
        if (auto && repeat === 'one' && current) {
          engine.seek(0)
          await engine.play().catch(() => loadAndPlay(current, true))
          set({ playing: true, progress: 0, resumeAt: 0 })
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
          else if (useSettings.getState().autoplaySimilar && current && !autoplayFetching) {
            // Autoplay similar: queue ended — fetch more like this and go on.
            autoplayFetching = true
            set({ buffering: true })
            try {
              const more = await similarTracks(current, queue, 15)
              if (more.length) {
                const extended = [...get().queue, ...more]
                set({ queue: extended, index: extended.length - more.length, history: [...get().history.slice(-30), current] })
                useUi.getState().toast(`Autoplay · more like ${leadArtist(current)}`)
                await loadAndPlay(more[0])
                return
              }
            } catch {
              /* fall through to stop */
            } finally {
              autoplayFetching = false
              set({ buffering: false })
            }
            set({ playing: false })
            return
          } else {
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
          set({ progress: 0, resumeAt: 0 })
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
        if (engine.audio.src) engine.seek(seconds)
        set({ progress: seconds, resumeAt: seconds })
      },
      setVolume: (v) => {
        cancelFade()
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
        // Reset seek UI now, not when the stream arrives.
        set({ index: i, current: queue[i], progress: 0, resumeAt: 0, duration: queue[i].duration || 0 })
        await loadAndPlay(queue[i])
      },
      setSpeed: (rate) => {
        useSettings.getState().setSpeed(rate)
        engine.setRate(rate)
        useUi.getState().toast(rate === 1 ? 'Speed: Normal' : `Speed: ${rate}×`)
      },
      startRadio: async (seed) => {
        useUi.getState().toast(`Starting ${leadArtist(seed)} radio…`)
        try {
          const queue = await radioFromTrack(seed)
          if (queue.length < 2) throw new Error('empty')
          set({ queue, index: 0, history: [] })
          await loadAndPlay(queue[0])
          useUi.getState().toast(`Radio · ${cleanTitle(seed.title)}`)
        } catch {
          useUi.getState().toast('Could not start radio. Try again.')
        }
      },
      startArtistRadio: async (name) => {
        useUi.getState().toast(`Starting ${name} radio…`)
        try {
          const queue = await radioFromArtist(name)
          if (!queue.length) throw new Error('empty')
          set({ queue, index: 0, history: [] })
          await loadAndPlay(queue[0])
          useUi.getState().toast(`Radio · ${name}`)
        } catch {
          useUi.getState().toast('Could not start radio. Try again.')
        }
      },
      clearQueue: () => {
        const { queue, index, current } = get()
        if (!queue.length) return
        if (current && queue[index]) {
          set({ queue: [queue[index]], index: 0, history: [] })
        } else {
          set({ queue: [], index: -1, history: [] })
        }
        useUi.getState().toast('Queue cleared')
      },
      saveQueueAsPlaylist: () => {
        const { queue } = get()
        if (!queue.length) return
        const name = `Queue · ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
        const p = useLibrary.getState().createPlaylistWithTracks(name, queue, 'Saved from your queue')
        useUi.getState().toast(`Saved as “${p.name}”`)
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
        resumeAt: s.resumeAt,
        duration: s.duration,
      }) as PlayerState,
      onRehydrateStorage: () => (state) => {
        if (!state?.current) return
        // Show saved position + metadata duration immediately, before
        // any stream loads — never 0:00 / 0:00 for a restored track.
        const dur = state.current.duration || state.duration || 0
        const pos = dur && state.resumeAt >= dur - 2 ? 0 : state.resumeAt || 0
        // Mutate directly: this can run synchronously during store
        // creation, before `usePlayer` itself is assigned.
        state.progress = pos
        state.resumeAt = pos
        state.duration = dur
        state.playing = false
        setTimeout(() => usePlayer.setState({ progress: pos, resumeAt: pos, duration: dur, playing: false }), 0)
      },
    },
  ),
)

// Wire audio element events into the store (once).
let lastResumeSave = 0
// Listening-time accumulation: delta between ticks, flushed in chunks.
let lastTickAt = 0
let pendingSeconds = 0
let pendingTrack: Track | null = null
function flushStats() {
  if (pendingTrack && pendingSeconds >= 1) {
    useStats.getState().recordSeconds(pendingTrack, Math.round(pendingSeconds))
  }
  pendingSeconds = 0
}
engine.audio.addEventListener('timeupdate', () => {
  if (loadInFlight) return // previous track's clock, not this one's
  const t = engine.audio.currentTime
  const now = performance.now()
  const { current, playing } = usePlayer.getState()
  if (playing && current && lastTickAt) {
    const delta = (now - lastTickAt) / 1000
    if (delta > 0 && delta < 2) {
      if (pendingTrack && pendingTrack.id !== current.id) flushStats()
      pendingTrack = current
      pendingSeconds += delta
      if (pendingSeconds >= 5) flushStats()
    }
  }
  lastTickAt = now
  // Persist position every ~5s (partialize write).
  if (Math.abs(t - lastResumeSave) >= 5) {
    lastResumeSave = t
    usePlayer.setState({ resumeAt: t })
  }
})
// Smooth progress via rAF (timeupdate alone ticks too coarsely).
function progressLoop() {
  const { playing, progress } = usePlayer.getState()
  if (playing && !loadInFlight && engine.audio.src) {
    const t = engine.audio.currentTime
    if (Math.abs(t - progress) > 0.04) usePlayer.setState({ progress: t })
  }
  requestAnimationFrame(progressLoop)
}
requestAnimationFrame(progressLoop)
// Apply persisted speed now and whenever it changes in settings.
engine.setRate(useSettings.getState().speed)
useSettings.subscribe((s, prev) => {
  if (s.speed !== prev.speed) engine.setRate(s.speed)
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
engine.audio.addEventListener('pause', () => {
  if (loadInFlight || engine.audio.ended) {
    usePlayer.setState({ playing: false })
    return
  }
  const t = engine.audio.currentTime
  lastResumeSave = t
  usePlayer.setState({ playing: false, progress: t, resumeAt: t })
})
// Save position when the tab/app is closed or backgrounded.
const savePosition = () => {
  flushStats()
  const { current } = usePlayer.getState()
  if (current && engine.audio.src && !loadInFlight) {
    usePlayer.setState({ resumeAt: engine.audio.currentTime })
  }
}
window.addEventListener('pagehide', savePosition)
window.addEventListener('beforeunload', savePosition)
engine.audio.addEventListener('ended', () => void usePlayer.getState().next(true))
engine.audio.addEventListener('error', () => {
  const { current, playing, progress } = usePlayer.getState()
  if (current && playing && !loadInFlight) void loadAndPlay(current, true, progress)
})
