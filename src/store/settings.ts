import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { safeJSONStorage } from '../utils/storage'

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const

interface SettingsState {
  /** When the queue ends, keep playing similar songs automatically. */
  autoplaySimilar: boolean
  /** Volume fade out/in seconds on track change (0 = off, max 8). */
  crossfadeSec: number
  /** Playback speed multiplier. */
  speed: number
  setAutoplaySimilar: (v: boolean) => void
  setCrossfadeSec: (v: number) => void
  setSpeed: (v: number) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      autoplaySimilar: true,
      crossfadeSec: 0,
      speed: 1,
      setAutoplaySimilar: (v) => set({ autoplaySimilar: v }),
      setCrossfadeSec: (v) => set({ crossfadeSec: Math.min(8, Math.max(0, v)) }),
      setSpeed: (v) => set({ speed: v }),
    }),
    { name: 'vibeify-settings', storage: safeJSONStorage() },
  ),
)
