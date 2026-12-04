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
    this.ground = []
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
    const columns = Math.max(1, Math.ceil(width / Cfg.colW))
    this.ground = Array.from({ length: columns }, () => 0)
  }

  setSetting(key, value) {
    if (key === 'count') Cfg.targetFlakes = Number(value)
    if (key === 'size') Cfg.flakeSizeScale = Number(value)
    if (key === 'wind') Cfg.windBias = Number(value) / 100
    if (key === 'drift') Cfg.driftDepth = Number(value)
    if (key === 'count') this.syncCount()
  }

  syncCount() {
    const target = Cfg.effectiveTargetFlakes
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
    return Cfg.fallSpeed
  }

  togglePause() {
    this.paused = !this.paused
    return this.paused
  }

  groundColumn(x) {
    return Math.max(0, Math.min(this.ground.length - 1, Math.floor(x / Cfg.colW)))
  }

  groundSurface(x) {
    const col = this.groundColumn(x)
    return this.height - this.ground[col]
  }

  depositGround(x, amount) {
    const col = this.groundColumn(x)
    const spread = [[0, 1], [-1, 0.75], [1, 0.75], [-2, 0.45], [2, 0.45], [-3, 0.2], [3, 0.2]]
    for (const [offset, weight] of spread) {
      const target = col + offset
      if (target < 0 || target >= this.ground.length) continue
      this.ground[target] = Math.min(Cfg.groundPileMax, this.ground[target] + amount * weight)
    }
  }

  update(delta) {
    if (this.paused) return
    const dt = Math.min(50, delta) / 1000
    const gust = Cfg.gustScale
    for (const flake of this.flakes) {
      flake.phase += dt * flake.swayFreq
      flake.y += flake.speed * dt
      flake.x += Math.sin(flake.phase) * flake.swayAmp * gust * dt + Cfg.windBias * 55 * flake.windFactor * dt
      const surface = this.groundSurface(flake.x)
      if (flake.y >= surface) {
        this.depositGround(flake.x, flake.radius * 0.12)
        Stats.addFlake()
        Object.assign(flake, this.createFlake())
        continue
      }
      if (flake.x < -16) flake.x = this.width + 12
      if (flake.x > this.width + 16) flake.x = -12
    }
  }

  drawGround(ctx) {
    if (!this.ground.some((h) => h > 0.5)) return
    ctx.beginPath()
    ctx.moveTo(0, this.height)
    for (let col = 0; col < this.ground.length; col += 1) {
      const x = col * Cfg.colW
      ctx.lineTo(x, this.height - this.ground[col])
    }
    ctx.lineTo(this.width, this.height)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255, 250, 242, 0.92)'
    ctx.fill()
    ctx.beginPath()
    for (let col = 0; col < this.ground.length; col += 1) {
      const x = col * Cfg.colW
      const y = this.height - this.ground[col]
      if (this.ground[col] > 0.6) {
        ctx.moveTo(x, y)
        ctx.lineTo(x + Cfg.colW, y)
      }
    }
    ctx.strokeStyle = 'rgba(255, 235, 180, 0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  draw() {
    const ctx = this.ctx
    this.drawGround(ctx)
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
