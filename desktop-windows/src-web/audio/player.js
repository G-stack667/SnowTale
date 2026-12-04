import { Cfg } from '../scene/config.js'

export class HolidayPlayer {
  constructor() {
    this.tracks = Cfg.builtInTracks.map((track, index) => ({
      ...track,
      url: `../assets-music/${encodeURIComponent(track.file)}`,
      isBuiltIn: true,
      index,
    }))
    this.currentIndex = 0
    this.isPlaying = false
    this.isShuffle = false
    this.volume = 0.68
    this.onStateChange = null
    this.audio = new Audio()
    this.audio.volume = this.volume
    this.audio.addEventListener('ended', () => this.nextTrack())
    this.restoreLocalTracks()
  }

  get currentTrack() {
    return this.tracks[Math.max(0, Math.min(this.currentIndex, this.tracks.length - 1))]
  }

  togglePlay() {
    if (this.isPlaying) this.pause()
    else this.playCurrent()
  }

  playTrack(index) {
    if (!this.tracks[index]) return
    this.currentIndex = index
    this.playCurrent()
  }

  pause() {
    this.isPlaying = false
    this.audio.pause()
    this.emit()
  }

  nextTrack() {
    if (!this.tracks.length) return
    if (this.isShuffle && this.tracks.length > 1) {
      let next = Math.floor(Math.random() * this.tracks.length)
      if (next === this.currentIndex) next = (this.currentIndex + 1) % this.tracks.length
      this.currentIndex = next
    } else {
      this.currentIndex = (this.currentIndex + 1) % this.tracks.length
    }
    if (this.isPlaying) this.playCurrent()
    else this.emit()
  }

  prevTrack() {
    if (!this.tracks.length) return
    this.currentIndex = (this.currentIndex - 1 + this.tracks.length) % this.tracks.length
    if (this.isPlaying) this.playCurrent()
    else this.emit()
  }

  playCurrent() {
    const track = this.currentTrack
    if (!track?.url) {
      this.isPlaying = false
      this.emit()
      return
    }
    if (this.audio.src !== track.url) this.audio.src = track.url
    this.audio.volume = this.volume
    this.audio.play().then(() => {
      this.isPlaying = true
      this.emit()
    }).catch(() => {
      this.isPlaying = false
      this.emit()
    })
  }

  setVolume(value) {
    this.volume = Number(value)
    this.audio.volume = this.volume
  }

  addLocalFiles(files) {
    const existing = new Set(this.tracks.map((track) => track.title))
    const added = []
    for (const file of files || []) {
      const title = file.name.replace(/\.[^.]+$/, '')
      if (existing.has(title)) continue
      const track = { title, subtitle: '本地音乐', url: URL.createObjectURL(file), isBuiltIn: false }
      existing.add(title)
      this.tracks.push(track)
      added.push(track)
    }
    this.persistLocalTracks()
    if (added.length) {
      this.currentIndex = this.tracks.indexOf(added[0])
      this.playCurrent()
    } else {
      this.emit()
    }
  }

  persistLocalTracks() {
    try {
      const local = this.tracks.filter((track) => !track.isBuiltIn).map(({ title, subtitle }) => ({ title, subtitle }))
      localStorage.setItem('snowtale_local_music', JSON.stringify(local))
    } catch { /* browser preview */ }
  }

  restoreLocalTracks() {
    try {
      const raw = localStorage.getItem('snowtale_local_music')
      if (!raw) return
      const local = JSON.parse(raw)
      const existing = new Set(this.tracks.map((track) => track.title))
      for (const track of local) {
        if (track?.title && !existing.has(track.title)) {
          existing.add(track.title)
          this.tracks.push({ title: track.title, subtitle: track.subtitle || '本地音乐', url: '', isBuiltIn: false })
        }
      }
    } catch { /* browser preview */ }
  }

  emit() {
    this.onStateChange?.()
  }
}

// 与原 Audio.swift 中 Jingle.play / playSantaArrival 对应的 Web Audio 合成音。
async function ensureAudioCtx(ctx) {
  if (ctx.state === 'suspended') await ctx.resume()
}

export async function playJingle() {
  const ctx = HolidayPlayer.audioCtx ||= new (window.AudioContext || window.webkitAudioContext)()
  await ensureAudioCtx(ctx)
  const notes = [[0, .24], [.30, .24], [.60, .36], [1.08, .24], [1.38, .24], [1.68, .36]]
  const freq = 659.25
  notes.forEach(([start, duration]) => bell(ctx, freq, start, duration, 0.11))
}

export async function playSantaArrival() {
  const ctx = HolidayPlayer.audioCtx ||= new (window.AudioContext || window.webkitAudioContext)()
  await ensureAudioCtx(ctx)
  const notes = [
    [0, .45, 523.25], [.14, .45, 659.25], [.28, .50, 783.99],
    [.42, .65, 1046.50], [.62, .85, 1318.51], [.95, .35, 783.99],
    [1.12, .40, 1046.50], [1.30, .85, 1567.98],
  ]
  notes.forEach(([start, duration, freq]) => bell(ctx, freq, start, duration, 0.10))
}

function bell(ctx, freq, start, duration, gain) {
  const osc = ctx.createOscillator()
  const osc2 = ctx.createOscillator()
  const osc3 = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = osc2.type = osc3.type = 'sine'
  osc.frequency.value = freq
  osc2.frequency.value = freq * 2.03
  osc3.frequency.value = freq * 3.91
  amp.gain.setValueAtTime(0, ctx.currentTime + start)
  amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
  osc.connect(amp); osc2.connect(amp); osc3.connect(amp); amp.connect(ctx.destination)
  [osc, osc2, osc3].forEach((o) => { o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + duration) })
}
