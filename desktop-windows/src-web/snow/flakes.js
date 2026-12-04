import { Cfg, Stats } from '../scene/config.js'

const LAYERS = [
  { size: [2.0, 3.3], speed: [24, 40], alpha: [0.36, 0.56], sway: [5, 10], wind: 0.5, z: 1 },
  { size: [3.4, 5.2], speed: [44, 70], alpha: [0.65, 0.85], sway: [9, 16], wind: 0.85, z: 2 },
  { size: [5.2, 8.2], speed: [75, 115], alpha: [0.88, 1.0], sway: [14, 24], wind: 1.15, z: 7 },
]

const rnd = (a, b) => a + Math.random() * (b - a)

export class SnowField {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.flakes = []
    this.paused = false
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1))
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.syncCount()
  }

  resize() {
    const { innerWidth: width, innerHeight: height } = window
    this.canvas.width = Math.floor(width * this.dpr)
    this.canvas.height = Math.floor(height * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.width = width
    this.height = height
  }

  setSetting(key, value) {
    if (key === 'count') Cfg.targetFlakes = Number(value)
    if (key === 'size') Cfg.flakeSizeScale = Number(value)
    if (key === 'wind') Cfg.windBias = Number(value) / 100
    if (key === 'drift') Cfg.driftDepth = Number(value)
    if (key === 'count') this.syncCount()
  }

  syncCount() {
    const target = Cfg.saveBattery ? Math.min(Cfg.targetFlakes, 140) : Cfg.targetFlakes
    while (this.flakes.length < target) this.flakes.push(this.createFlake(true))
    if (this.flakes.length > target) this.flakes.length = target
  }

  applyBatterySaver() {
    this.syncCount()
  }

  createFlake(anywhere = false) {
    const layer = LAYERS[Math.floor(Math.random() * LAYERS.length)]
    const size = rnd(...layer.size) * Cfg.flakeSizeScale
    return {
      x: Math.random() * this.width,
      y: anywhere ? Math.random() * this.height : -10 - Math.random() * 40,
      radius: size,
      speed: rnd(...layer.speed) * this.fallSpeed(),
      swayAmp: rnd(...layer.sway),
      swayFreq: rnd(0.7, 1.4),
      phase: Math.random() * Math.PI * 2,
      windFactor: layer.wind,
      opacity: rnd(...layer.alpha),
      inFront: Math.random() < Cfg.inFrontFraction,
      sparkle: Math.random() < 0.08,
    }
  }

  fallSpeed() {
    const fraction = Math.max(0, Math.min(1, (Cfg.targetFlakes - 40) / 910))
    return 1.15 + fraction * 1.95
  }

  togglePause() {
    this.paused = !this.paused
    return this.paused
  }

  update(delta) {
    if (this.paused) return
    const dt = Math.min(50, delta) / 1000
    const gust = 0.75 + Math.max(0, Math.min(1, (Cfg.targetFlakes - 40) / 910)) * 1.10
    for (const flake of this.flakes) {
      flake.phase += dt * flake.swayFreq
      flake.y += flake.speed * dt
      flake.x += Math.sin(flake.phase) * flake.swayAmp * gust * dt + Cfg.windBias * 55 * flake.windFactor * dt
      if (flake.y > this.height + 12) {
        Object.assign(flake, this.createFlake())
        Stats.addFlake()
      }
      if (flake.x < -16) flake.x = this.width + 12
      if (flake.x > this.width + 16) flake.x = -12
    }
  }

  draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    for (const flake of this.flakes) {
      const pulse = flake.sparkle ? 0.72 + Math.sin(flake.phase * 3) * 0.28 : 1
      ctx.beginPath()
      ctx.fillStyle = `rgba(255,252,244,${flake.opacity * pulse})`
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
      ctx.fill()
      if (flake.sparkle) {
        ctx.strokeStyle = `rgba(255,235,180,${flake.opacity * 0.55})`
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(flake.x - flake.radius * 1.6, flake.y)
        ctx.lineTo(flake.x + flake.radius * 1.6, flake.y)
        ctx.moveTo(flake.x, flake.y - flake.radius * 1.6)
        ctx.lineTo(flake.x, flake.y + flake.radius * 1.6)
        ctx.stroke()
      }
    }
  }
}
