import { useEffect, useState } from 'react'
import { hiResArtwork } from '../../utils/format'

/**
 * Artwork image with a smooth fade-in on load (no pop-in), lazy by default.
 * Requests the 500x500 CDN variant; if that 404s, falls back to the
 * original URL, and if that fails too, hides instead of showing a
 * broken-image icon. Cached images show instantly.
 */
export function Artwork({
  src,
  alt = '',
  className = '',
  eager = false,
}: {
  src?: string
  alt?: string
  className?: string
  eager?: boolean
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(0) // 0 = hi-res, 1 = original, 2 = give up
  useEffect(() => {
    setLoaded(false)
    setFailed(0)
  }, [src])
  if (!src || failed >= 2) return null
  const hiRes = hiResArtwork(src)
  const current = failed === 0 ? hiRes : src
  return (
    <img
      src={current}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'low'}
      ref={(el) => {
        if (el?.complete && el.naturalWidth > 0) setLoaded(true)
      }}
      onLoad={() => setLoaded(true)}
      onError={() => {
        setLoaded(false)
        setFailed((f) => (hiRes === src ? 2 : f + 1))
      }}
      className={`artwork-fade ${loaded ? 'is-loaded' : ''} ${className}`}
    />
  )
}
