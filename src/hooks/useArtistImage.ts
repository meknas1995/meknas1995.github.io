import { useEffect, useState } from 'react'
import { getArtistImage, peekArtistImage } from '../services/artistImage'

export type ArtistImageState =
  | { status: 'loading'; src: null }
  | { status: 'ready'; src: string }
  | { status: 'none'; src: null }

/** Real artist photo (Deezer), resolved + cached by the artistImage service. */
export function useArtistImage(name: string): ArtistImageState {
  const [resolved, setResolved] = useState<{ name: string; url: string | null } | null>(null)

  useEffect(() => {
    if (peekArtistImage(name) !== undefined) return
    let alive = true
    void getArtistImage(name).then((url) => {
      if (alive) setResolved({ name, url })
    })
    return () => {
      alive = false
    }
  }, [name])

  // Cache hit renders instantly (no shimmer flash on repeat visits).
  const peeked = peekArtistImage(name)
  if (peeked !== undefined) {
    return peeked ? { status: 'ready', src: peeked } : { status: 'none', src: null }
  }
  if (resolved?.name === name) {
    return resolved.url ? { status: 'ready', src: resolved.url } : { status: 'none', src: null }
  }
  return { status: 'loading', src: null }
}
