import { useEffect, useState } from 'react'

/**
 * Artwork image with a smooth fade-in on load (no pop-in), lazy by default.
 * Cached images that are already complete show instantly.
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
  useEffect(() => setLoaded(false), [src])
  if (!src) return null
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      ref={(el) => {
        if (el?.complete && el.naturalWidth > 0) setLoaded(true)
      }}
      onLoad={() => setLoaded(true)}
      className={`artwork-fade ${loaded ? 'is-loaded' : ''} ${className}`}
    />
  )
}
