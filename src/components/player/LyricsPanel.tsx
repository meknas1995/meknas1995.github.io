import { Mic2 } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { engine } from '../../services/audio/engine'
import { getLyrics, peekLyrics, type LyricLine, type Lyrics } from '../../services/lyrics'
import { usePlayer } from '../../store/player'
import type { Track } from '../../types'
import { cleanTitle } from '../../utils/format'

/**
 * Lyrics for the current track (LRCLIB), Apple-Music smooth:
 *  - rAF loop reads audio.currentTime directly; state changes only when the
 *    active line actually changes, so highlighting lands exactly on time.
 *  - Auto-scroll is a manually eased scrollTop animation (active line held
 *    at ~40% height), cancelled instantly by manual scroll, resuming after
 *    a short hold.
 *  - Lines cross-fade scale/opacity/blur with distance from the active line.
 *  - Prefetched lyrics render instantly from cache (no skeleton flash).
 */

const LEAD = 0.1 // highlight a hair early so it feels locked to the vocal
const HOLD_MS = 3500 // manual-scroll hold before auto-scroll resumes
const SCROLL_MS = 620

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Binary search: last line whose time <= t (+lead). */
function activeAt(lines: LyricLine[], t: number): number {
  let lo = 0
  let hi = lines.length - 1
  let idx = -1
  const target = t + LEAD
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].time <= target) {
      idx = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return idx
}

export function LyricsPanel({ track }: { track: Track }) {
  const seek = usePlayer((s) => s.seek)
  // Instant first paint when lyrics were prefetched.
  const [lyrics, setLyrics] = useState<Lyrics | null | undefined>(() => peekLyrics(track))
  const [activeIndex, setActiveIndex] = useState(-1)

  const listRef = useRef<HTMLDivElement>(null)
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeRef = useRef(-1)
  const holdUntilRef = useRef(0)
  const animRef = useRef(0)
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const positionedRef = useRef(false)

  // Load (or reuse in-flight prefetch). Keyed by track id via parent `key`,
  // but stay correct if the track prop ever changes in place.
  useEffect(() => {
    let alive = true
    const cached = peekLyrics(track)
    if (cached !== undefined) {
      setLyrics(cached)
      return
    }
    setLyrics(undefined)
    getLyrics(track).then((result) => {
      if (alive) setLyrics(result)
    })
    return () => {
      alive = false
    }
  }, [track])

  const synced = lyrics?.synced ?? null

  /* ---------- eased auto-scroll ---------- */
  const cancelScrollAnim = useCallback(() => {
    if (animRef.current) cancelAnimationFrame(animRef.current)
    animRef.current = 0
  }, [])

  const scrollToLine = useCallback(
    (index: number, instant = false) => {
      const box = listRef.current
      const line = lineRefs.current[index]
      if (!box || !line) return
      const target = Math.max(
        0,
        line.offsetTop + line.offsetHeight / 2 - box.clientHeight * 0.4,
      )
      cancelScrollAnim()
      if (instant || reducedMotion() || Math.abs(box.scrollTop - target) < 2) {
        box.scrollTop = target
        return
      }
      const from = box.scrollTop
      const delta = target - from
      const started = performance.now()
      const step = (now: number) => {
        const p = Math.min(1, (now - started) / SCROLL_MS)
        // easeOutQuint — fast start, feather-soft landing, no overshoot
        const eased = 1 - Math.pow(1 - p, 5)
        box.scrollTop = from + delta * eased
        if (p < 1) animRef.current = requestAnimationFrame(step)
        else animRef.current = 0
      }
      animRef.current = requestAnimationFrame(step)
    },
    [cancelScrollAnim],
  )

  /* ---------- rAF sync against the audio clock ---------- */
  useEffect(() => {
    if (!synced) return
    let raf = 0
    const tick = () => {
      const idx = activeAt(synced, engine.audio.currentTime)
      if (idx !== activeRef.current) {
        activeRef.current = idx
        setActiveIndex(idx)
        if (idx >= 0 && Date.now() >= holdUntilRef.current) {
          scrollToLine(idx, !positionedRef.current)
          positionedRef.current = true
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [synced, scrollToLine])

  // First paint of synced lyrics: jump straight to the current line
  // (before paint, so there's no visible scroll from the top).
  useLayoutEffect(() => {
    if (!synced || positionedRef.current) return
    const idx = activeAt(synced, engine.audio.currentTime)
    activeRef.current = idx
    setActiveIndex(idx)
    if (idx > 0) scrollToLine(idx, true)
    positionedRef.current = true
  }, [synced, scrollToLine])

  /* ---------- manual scroll: hold, then glide back ---------- */
  useEffect(() => {
    const box = listRef.current
    if (!box || !synced) return
    const onUserScroll = () => {
      holdUntilRef.current = Date.now() + HOLD_MS
      cancelScrollAnim()
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = setTimeout(() => {
        if (activeRef.current >= 0) scrollToLine(activeRef.current)
      }, HOLD_MS + 60)
    }
    box.addEventListener('wheel', onUserScroll, { passive: true })
    box.addEventListener('touchmove', onUserScroll, { passive: true })
    box.addEventListener('pointerdown', onUserScroll, { passive: true })
    return () => {
      box.removeEventListener('wheel', onUserScroll)
      box.removeEventListener('touchmove', onUserScroll)
      box.removeEventListener('pointerdown', onUserScroll)
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
      cancelScrollAnim()
    }
  }, [synced, cancelScrollAnim, scrollToLine])

  const onTapLine = (line: LyricLine, index: number) => {
    seek(line.time)
    // Immediate highlight + glide, don't wait for the next rAF tick.
    activeRef.current = index
    setActiveIndex(index)
    holdUntilRef.current = 0
    scrollToLine(index)
  }

  /* ---------- states (fixed height: player controls never shift) ---------- */
  if (lyrics === undefined) {
    return (
      <div className="flex h-[44dvh] flex-col justify-center gap-4 px-4" aria-label="Loading lyrics">
        {[72, 88, 60, 80, 52].map((w, i) => (
          <div
            key={i}
            className="h-6 animate-pulse rounded-full bg-white/[0.07]"
            style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }}
          />
        ))}
        <p className="pt-2 text-sm font-medium text-fog">Finding lyrics…</p>
      </div>
    )
  }

  if (!lyrics || lyrics.instrumental) {
    return (
      <div className="flex h-[44dvh] flex-col items-center justify-center gap-3 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full border border-line bg-panel text-fog">
          <Mic2 size={22} />
        </span>
        <p className="font-display text-xl text-cream">
          {lyrics?.instrumental ? 'Instrumental track' : 'Lyrics not available'}
        </p>
        <p className="max-w-xs text-sm leading-relaxed text-fog">
          {lyrics?.instrumental
            ? 'No words here — just feel the music.'
            : `We couldn't find lyrics for “${cleanTitle(track.title)}” yet.`}
        </p>
      </div>
    )
  }

  if (synced) {
    return (
      <div
        ref={listRef}
        className="no-scrollbar relative h-[44dvh] overflow-y-auto overscroll-contain px-1 [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_86%,transparent)]"
        aria-label="Synced lyrics"
      >
        {/* Spacers let the first/last lines reach the 40% anchor point. */}
        <div className="h-[16dvh]" aria-hidden />
        {synced.map((line, i) => {
          const dist = activeIndex < 0 ? i + 1 : Math.abs(i - activeIndex)
          const isActive = i === activeIndex
          const opacity = isActive ? 1 : dist === 1 ? 0.55 : dist === 2 ? 0.38 : 0.26
          const blur = isActive || reducedMotion() ? 0 : dist === 1 ? 0.6 : 1.4
          return (
            <button
              key={`${line.time}-${i}`}
              ref={(el) => {
                lineRefs.current[i] = el
              }}
              onClick={() => onTapLine(line, i)}
              aria-current={isActive ? 'true' : undefined}
              className={`block w-full origin-left rounded-xl px-3 py-2 text-left font-display text-[21px] font-semibold leading-snug transition-[opacity,transform,filter,color] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:text-[24px] ${
                isActive ? 'text-cream' : 'text-fog hover:text-cream'
              }`}
              style={{
                opacity,
                transform: `scale(${isActive ? 1 : 0.965}) translateZ(0)`,
                filter: blur ? `blur(${blur}px)` : undefined,
                willChange: dist <= 1 ? 'transform, opacity, filter' : undefined,
              }}
            >
              {line.text || '♪'}
            </button>
          )
        })}
        <p className="px-3 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-fog/60">
          Lyrics via LRCLIB · tap a line to jump
        </p>
        <div className="h-[18dvh]" aria-hidden />
      </div>
    )
  }

  return (
    <div
      className="no-scrollbar h-[44dvh] overflow-y-auto overscroll-contain px-1 py-6 [mask-image:linear-gradient(to_bottom,transparent,black_10%,black_90%,transparent)]"
      aria-label="Lyrics"
    >
      {lyrics.plain?.split('\n').map((line, i) => (
        <p
          key={i}
          className={`px-3 py-1 font-display text-[19px] font-medium leading-snug text-cream/85 sm:text-[21px] ${
            line.trim() ? '' : 'py-3'
          }`}
        >
          {line}
        </p>
      ))}
      <p className="px-3 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-fog/60">
        Lyrics via LRCLIB
      </p>
    </div>
  )
}
