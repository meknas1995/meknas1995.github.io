import type { Track } from '../types'
import { cleanTitle, creditLine } from '../utils/format'
import { getStreamUrl } from './api/saavn'

/**
 * Download a song as an audio file. The Saavn CDN sends
 * `Access-Control-Allow-Origin: *` (verified 2026-12-23), so we can fetch
 * the stream as a blob with progress. If that ever fails (CORS/network),
 * fall back to opening the stream in a new tab.
 */
export async function downloadTrack(
  track: Track,
  onProgress?: (pct: number | null) => void,
): Promise<'saved' | 'opened'> {
  const url = await getStreamUrl(track.id)
  const ext = /\.m4a(\?|$)/i.test(url) ? 'm4a' : /\.mp3(\?|$)/i.test(url) ? 'mp3' : 'mp4'
  const filename = `${cleanTitle(track.title)} - ${creditLine(track)}.${ext}`.replace(
    /[\\/:*?"<>|]/g,
    '',
  )
  try {
    const res = await fetch(url)
    if (!res.ok || !res.body) throw new Error(`Download ${res.status}`)
    const total = Number(res.headers.get('content-length')) || 0
    const reader = res.body.getReader()
    const chunks: BlobPart[] = []
    let received = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        received += value.length
        onProgress?.(total ? Math.round((received / total) * 100) : null)
      }
    }
    const blob = new Blob(chunks, { type: res.headers.get('content-type') || 'audio/mp4' })
    const objectUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = objectUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000)
    return 'saved'
  } catch {
    window.open(url, '_blank', 'noopener')
    return 'opened'
  }
}
