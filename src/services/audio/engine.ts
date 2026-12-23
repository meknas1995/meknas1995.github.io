/**
 * Single global HTMLAudioElement for VIBEIFY.
 * One instance only — playback persists across routes.
 */
class AudioEngine {
  audio: HTMLAudioElement
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private source: MediaElementAudioSourceNode | null = null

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

  /** Returns an analyser if WebAudio routing works, else null (fallback bars). */
  getAnalyser(): AnalyserNode | null {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        this.ctx = new AC()
        this.source = this.ctx.createMediaElementSource(this.audio)
        this.analyser = this.ctx.createAnalyser()
        this.analyser.fftSize = 128
        this.source.connect(this.analyser)
        this.analyser.connect(this.ctx.destination)
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return this.analyser
    } catch {
      return null
    }
  }
}

export const engine = new AudioEngine()
