/**
 * Single global HTMLAudioElement for VIBEIFY.
 * One instance only — playback persists across routes.
 */
class AudioEngine {
  audio: HTMLAudioElement

  constructor() {
    this.audio = new Audio()
    this.audio.preload = 'auto'
    this.audio.crossOrigin = 'anonymous'
  }

  load(url: string) {
    if (this.audio.src !== url) this.audio.src = url
  }

  async play() {
    await this.audio.play()
  }

  pause() {
    this.audio.pause()
  }

  seek(seconds: number) {
    if (Number.isFinite(seconds)) this.audio.currentTime = Math.max(0, seconds)
  }

  setVolume(v: number) {
    this.audio.volume = Math.min(1, Math.max(0, v))
  }

  setMuted(m: boolean) {
    this.audio.muted = m
  }

  setRate(rate: number) {
    const a = this.audio as HTMLAudioElement & {
      preservesPitch?: boolean
      webkitPreservesPitch?: boolean
    }
    a.preservesPitch = true
    a.webkitPreservesPitch = true
    a.playbackRate = rate
  }

}

export const engine = new AudioEngine()
