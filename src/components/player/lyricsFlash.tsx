import { forwardRef, useEffect, useState } from 'react'
import type { LyricsFlashStyle } from '../../store/settings'

/**
 * One lyrics word rendered in the chosen flash style. Shared by the live
 * LyricsPanel and the Settings preview so the preview is exactly what plays.
 *
 * Karaoke/underline progress comes from CSS vars (--fill-pct / --fill-num)
 * that the LyricsPanel rAF loop writes directly on the active word element
 * (no React state per frame). In preview mode a CSS loop animates the vars.
 */

export type WordState = 'now' | 'sung' | 'next'

interface FlashWordProps {
  word: string
  state: WordState
  style: LyricsFlashStyle
  /** Seconds this word is sung for (letter/wave stagger timing). */
  duration?: number
  /** Settings preview: loop the animation instead of rAF-driven vars. */
  preview?: boolean
  className?: string
  onClick?: (e: React.MouseEvent) => void
}

const BASE =
  'relative inline-block origin-bottom rounded-lg transition-[opacity,transform,color,text-shadow,background-color,box-shadow] duration-[180ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]'

function letters(word: string, cls: string, delayFor: (i: number) => number, dur?: number) {
  return word.split('').map((ch, i) => (
    <span
      key={i}
      className={`inline-block ${cls}`}
      style={{
        animationDelay: `${delayFor(i)}ms`,
        ...(dur ? { animationDuration: `${dur}ms` } : {}),
      }}
    >
      {ch}
    </span>
  ))
}

export const FlashWord = forwardRef<HTMLSpanElement, FlashWordProps>(function FlashWord(
  { word, state, style, duration = 0.5, preview = false, className = '', onClick },
  ref,
) {
  const durMs = Math.max(160, duration * 1000)

  if (state !== 'now') {
    const sung = state === 'sung'
    return (
      <span
        ref={ref}
        onClick={onClick}
        className={`${BASE} ${className} ${
          sung
            ? style === 'light-sweep' || style === 'karaoke' || style === 'letter'
              ? 'text-[#8fb0ec]'
              : 'text-cream/85'
            : 'text-cream/35'
        }`}
      >
        {word}
      </span>
    )
  }

  switch (style) {
    case 'light-sweep':
      // A bright light band travels left→right across the word over its
      // duration (band centre maps --fill-pct 0–100% to -20%–120% so it
      // enters and exits fully); letters flare as it passes, then settle
      // to the sung colour. ::after sparkle rides the light head.
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} lyr-sweep font-extrabold ${preview ? 'lyr-fill-loop' : ''}`}
          style={{
            transform: 'scale(1.08)',
            backgroundImage:
              'linear-gradient(90deg,#8fb0ec 0%,#b9d0ff calc(var(--fill-pct,0%) * 1.4 - 38%),#ffffff calc(var(--fill-pct,0%) * 1.4 - 24%),#ffffff calc(var(--fill-pct,0%) * 1.4 - 16%),rgba(186,210,255,0.75) calc(var(--fill-pct,0%) * 1.4 - 4%),rgba(242,240,233,0.30) calc(var(--fill-pct,0%) * 1.4 + 8%))',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: 'drop-shadow(0 0 16px rgba(143,176,236,0.75)) drop-shadow(0 0 42px rgba(52,84,161,0.55))',
          }}
        >
          {word}
        </span>
      )

    case 'pill':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} bg-gradient-to-r from-[#3454A1] to-[#4A6FC4] px-[0.22em] font-extrabold text-white shadow-[0_0_24px_rgba(74,111,196,0.9),0_0_56px_rgba(52,84,161,0.65)] [text-shadow:0_0_18px_rgba(255,255,255,0.9),0_0_42px_rgba(74,111,196,1)]`}
          style={{ transform: 'scale(1.18) translateY(-2px)' }}
        >
          {word}
        </span>
      )

    case 'karaoke':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} font-extrabold ${preview ? 'lyr-fill-loop' : ''}`}
          style={{
            transform: 'scale(1.08)',
            backgroundImage:
              'linear-gradient(90deg,#ffffff 0%,#8fb0ec var(--fill-pct,0%),rgba(242,240,233,0.32) var(--fill-pct,0%))',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            filter: 'drop-shadow(0 0 14px rgba(74,111,196,0.55))',
          }}
        >
          {word}
        </span>
      )

    case 'neon':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} lyr-neon font-extrabold text-white`}
          style={{ transform: 'scale(1.12)' }}
        >
          {word}
        </span>
      )

    case 'underline':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} font-extrabold text-white ${preview ? 'lyr-fill-loop' : ''}`}
          style={{
            transform: 'scale(1.08)',
            textShadow: '0 0 22px rgba(74,111,196,0.8)',
          }}
        >
          {word}
          <span
            aria-hidden
            className="absolute -bottom-[0.08em] left-0 h-[0.14em] w-full origin-left rounded-full bg-gradient-to-r from-[#3454A1] to-[#8fb0ec] shadow-[0_0_16px_rgba(74,111,196,0.9)]"
            style={{ transform: 'scaleX(var(--fill-num,0))' }}
          />
        </span>
      )

    case 'bounce':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} lyr-bounce font-extrabold text-white`}
          style={{ textShadow: '0 0 26px rgba(74,111,196,0.95),0 0 8px rgba(255,255,255,0.7)' }}
        >
          {word}
        </span>
      )

    case 'wave':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} font-extrabold text-white`}
          style={{ textShadow: '0 0 24px rgba(74,111,196,0.85)' }}
        >
          {letters(word, 'lyr-wave-letter', (i) => i * 55)}
        </span>
      )

    case 'letter':
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} font-extrabold`}
          style={{ transform: 'scale(1.08)' }}
        >
          {letters(
            word,
            'lyr-letter',
            (i) => (i / Math.max(1, word.length)) * durMs,
            Math.max(220, durMs * 0.45),
          )}
        </span>
      )

    case 'minimal':
    default:
      return (
        <span
          ref={ref}
          onClick={onClick}
          className={`${BASE} ${className} font-extrabold text-white`}
        >
          {word}
        </span>
      )
  }
})

/**
 * Settings preview: the sample word loops the chosen animation.
 * Remounts on a cycle so one-shot keyframes (bounce/wave/letter) replay.
 */
export function FlashPreview({ style }: { style: LyricsFlashStyle }) {
  const [cycle, setCycle] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setCycle((c) => c + 1), 1900)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="font-display text-[21px] font-semibold leading-none" aria-hidden>
      <FlashWord
        key={cycle}
        word="Vibeify"
        state="now"
        style={style}
        duration={1.15}
        preview
      />
    </span>
  )
}
