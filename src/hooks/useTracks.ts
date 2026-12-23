import { useEffect, useState } from 'react'
import type { Track } from '../types'
import { searchRich } from '../services/api/saavn'

export function useTracks(query: string, min = 14) {
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    searchRich(query, min, ctrl.signal)
      .then((t) => {
        if (!ctrl.signal.aborted) setTracks(t)
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'Failed to load')
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false)
      })
    return () => ctrl.abort()
  }, [query, min, nonce])

  return { tracks, loading, error, retry: () => setNonce((n) => n + 1) }
}
