import { Cfg, Stats } from '../scene/config.js'

const LAYERS = [
  { size: [2.0, 3.3], speed: [24, 40], alpha: [0.36, 0.56], sway: [5, 10], wind: 0.5, z: 1, group: 0.28 },
  { size: [3.4, 5.2], speed: [44, 70], alpha: [0.65, 0.85], sway: [9, 16], wind: 0.85, z: 2, group: 0.34 },
  { size: [5.2, 8.2], speed: [75, 115], alpha: [0.88, 1.0], sway: [14, 24], wind: 1.15, z: 7, group: 0.38 },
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
    const roll = Math.random()
    const layer = roll < LAYERS[0].group ? LAYERS[0] : roll < LAYERS[0].group + LAYERS[1].group ? LAYERS[1] : LAYERS[2]
    const size = rnd(...layer.size) * Cfg.flakeSizeScale
    const sparkle = layer === LAYERS[2] ? Math.random() < 0.75 : layer === LAYERS[1] ? Math.random() < 0.35 : false
    const visual = size * 2.2 * (sparkle ? 1.95 : 1.25)
    return {
      x: rnd(-40, this.width + 40),
      y: anywhere ? Math.random() * this.height : this.height + rnd(2, 30),
      radius: visual,
      physicsSize: size,
      speed: rnd(...layer.speed) * this.fallSpeed(),
      swayAmp: rnd(...layer.sway),
      swayFreq: rnd(0.6, 1.6),
      phase: Math.random() * Math.PI * 2,
      windFactor: layer.wind,
      opacity: rnd(...layer.alpha),
      inFront: layer === LAYERS[0] && Math.random() < Cfg.inFrontFraction,
      sparkle,
      rotation: Math.random() * 1.05,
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

  capAt(col) {
    const edgeDist = Math.min(col + 0.5, this.ground.length - col - 0.5) * Cfg.colW
    const t = Math.min(1, edgeDist / (Cfg.groundPileMax * 2.2))
    return Cfg.groundPileMax * Math.sqrt(t)
  }

  depositGround(x, amount) {
    const col = this.groundColumn(x)
    const spread = [[0, 1], [-1, 0.75], [1, 0.75], [-2, 0.45], [2, 0.45], [-3, 0.2], [3, 0.2]]
    for (const [offset, weight] of spread) {
      const target = col + offset
      if (target < 0 || target >= this.ground.length) continue
      this.ground[target] = Math.min(this.capAt(target), this.ground[target] + amount * weight)
    }
  }

  relaxGround() {
    let moved = false
    for (let i = 0; i < this.ground.length - 1; i += 1) {
      const diff = this.ground[i] - this.ground[i + 1]
      if (Math.abs(diff) > 1.0) {
        const m = (Math.abs(diff) - 1.0) * 0.3 * Math.sign(diff)
        this.ground[i] = Math.max(0, Math.min(this.capAt(i), this.ground[i] - m))
        this.ground[i + 1] = Math.max(0, Math.min(this.capAt(i + 1), this.ground[i + 1] + m))
        if (Math.abs(m) > 0.02) moved = true
      }
    }
    return moved
  }

  update(delta) {
    if (this.paused) return
    const dt = Math.min(50, delta) / 1000
    const time = performance.now() / 1000
    const gust = (14 * Math.sin(time * 0.11) + 9 * Math.sin(time * 0.37 + 1.3) + 6 * Math.sin(time * 0.9 + 0.4)) * Cfg.gustScale
    const wind = Cfg.windBias * 150 + gust
    for (const flake of this.flakes) {
      flake.phase += dt * flake.swayFreq
      const sway = Math.sin(time * flake.swayFreq + flake.phase) * flake.swayAmp
      flake.x += (wind * flake.windFactor + sway) * dt
      flake.y += flake.speed * dt
      if (flake.sparkle) flake.rotation += dt * 0.5
      const surface = this.groundSurface(flake.x)
      if (flake.y <= surface) {
        this.depositGround(flake.x, flake.physicsSize * 0.12)
        Stats.addFlake()
        Object.assign(flake, this.createFlake())
        continue
      }
      if (flake.x < -40) flake.x += this.width + 80
      if (flake.x > this.width + 40) flake.x -= this.width + 80
      if (flake.y > this.height + 20) Object.assign(flake, this.createFlake())
    }
    this.relaxGround()
  }

  drawGround(ctx) {
    if (!this.ground.some((h) => h > 0.5)) return
    const path = new Path2D()
    path.moveTo(0, this.height)
    for (let col = 0; col < this.ground.length; col += 1) {
      const x = col * Cfg.colW
      path.lineTo(x, this.height - this.ground[col])
    }
    path.lineTo(this.width, this.height)
    path.closePath()
    ctx.fillStyle = 'rgba(133, 158, 219, 0.90)'
    ctx.save(); ctx.translate(0, -1.5); ctx.fill(path); ctx.restore()
    ctx.fillStyle = 'rgba(255, 251, 244, 0.97)'
    ctx.fill(path)
    ctx.beginPath()
    let started = false
    for (let col = 0; col < this.ground.length; col += 1) {
      const x = col * Cfg.colW
      const y = this.height - this.ground[col] + 0.6
      if (this.ground[col] > 0.6) {
        if (started) ctx.lineTo(x, y)
        else { ctx.moveTo(x, y); started = true }
      } else {
        started = false
      }
    }
    ctx.strokeStyle = 'rgba(255, 219, 133, 0.72)'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  drawSparkle(ctx, flake) {
    const r = flake.radius
    ctx.save()
    ctx.translate(flake.x, flake.y)
    ctx.rotate(flake.rotation)
    ctx.strokeStyle = `rgba(255,252,238,${flake.opacity})`
    ctx.lineWidth = Math.max(0.8, r * 0.18)
    ctx.lineCap = 'round'
    for (let arm = 0; arm < 6; arm += 1) {
      const angle = arm * Math.PI / 3
      const dx = Math.cos(angle)
      const dy = Math.sin(angle)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(dx * r, dy * r)
      ctx.stroke()
      for (const frac of [0.45, 0.72]) {
        const bx = dx * r * frac
        const by = dy * r * frac
        for (const side of [-1, 1]) {
          const ba = angle + side * Math.PI / 3.4
          ctx.beginPath()
          ctx.moveTo(bx, by)
          ctx.lineTo(bx + Math.cos(ba) * r * 0.28, by + Math.sin(ba) * r * 0.28)
          ctx.stroke()
        }
      }
    }
    ctx.restore()
  }

  draw() {
    const ctx = this.ctx
    this.drawGround(ctx)
    for (const flake of this.flakes) {
      const pulse = flake.sparkle ? 0.72 + Math.sin(flake.phase * 3) * 0.28 : 1
      if (flake.sparkle) {
        this.drawSparkle(ctx, flake)
      } else {
        const grad = ctx.createRadialGradient(flake.x, flake.y, 0, flake.x, flake.y, flake.radius)
        grad.addColorStop(0, `rgba(255,255,247,${flake.opacity * pulse})`)
        grad.addColorStop(0.32, `rgba(255,245,219,${flake.opacity * 0.72 * pulse})`)
        grad.addColorStop(0.62, `rgba(255,214,133,${flake.opacity * 0.22 * pulse})`)
        grad.addColorStop(1, 'rgba(255,204,115,0)')
        ctx.beginPath()
        ctx.fillStyle = grad
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
}
