import { Cfg } from './config.js'

export class GarlandScene {
  constructor(width) {
    this.width = width
    this.bulbs = []
    this.rebuild()
  }

  resize(width) {
    this.width = width
    this.rebuild()
  }

  rebuild() {
    this.bulbs = []
    if (!Cfg.garlandsEnabled || this.width < 120) return

    const count = Math.max(8, Math.floor(this.width / 58))
    const palette = Cfg.garlandPalettes[Cfg.garlandPreset]
    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1)
      this.bulbs.push({
        x: 18 + u * (this.width - 36),
        y: 18 + Math.sin(u * Math.PI) * 14,
        color: palette[i % palette.length],
        phase: i * 0.85,
      })
    }
  }

  draw(ctx, time) {
    if (!this.bulbs.length) return

    ctx.strokeStyle = 'rgba(23,61,35,0.92)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    this.bulbs.forEach((bulb, index) => {
      if (index === 0) ctx.moveTo(bulb.x, bulb.y)
      else ctx.lineTo(bulb.x, bulb.y)
    })
    ctx.stroke()

    const freq = 1.2 + Cfg.garlandTwinkle * 7.8
    for (const bulb of this.bulbs) {
      const pulse = 0.5 + 0.5 * Math.sin(time * freq + bulb.phase)
      ctx.globalAlpha = 0.35 + pulse * 0.65
      ctx.fillStyle = bulb.color
      ctx.beginPath()
      ctx.arc(bulb.x, bulb.y + 5, 3.2 + pulse * 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

export class PlowScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.active = false
    this.x = -120
    this.direction = 1
    this.lastTrip = -999
  }

  resize(width, height) {
    this.width = width
    this.height = height
  }

  maybeSweep(time) {
    if (this.active) return
    if (time - this.lastTrip > Cfg.sweepInterval) this.start()
  }

  start() {
    this.active = true
    this.direction = Math.random() > 0.5 ? 1 : -1
    this.x = this.direction > 0 ? -120 : this.width + 120
  }

  update(delta) {
    if (!this.active) return
    const speed = this.width / Cfg.sweepDuration / 1000 * Cfg.plowSpeedScale
    this.x += this.direction * speed * delta
    const finished = this.direction > 0 ? this.x > this.width + 120 : this.x < -120
    if (finished) {
      this.active = false
      this.lastTrip = performance.now() / 1000
    }
  }

  draw(ctx) {
    if (!this.active) return
    const style = Cfg.plowStyles[Cfg.plowStyle]
    const y = this.height - 28

    ctx.save()
    ctx.translate(this.x, y)
    ctx.scale(this.direction, 1)

    ctx.fillStyle = style.body
    ctx.beginPath()
    ctx.roundRect(-44, -22, 72, 20, 6)
    ctx.fill()

    ctx.fillStyle = style.cabin
    ctx.beginPath()
    ctx.roundRect(18, -34, 28, 24, 5)
    ctx.fill()

    ctx.fillStyle = '#20242e'
    for (const wheelX of [-28, 14]) {
      ctx.beginPath()
      ctx.arc(wheelX, -3, 9, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }
}

export class ReindeerScene {
  constructor(width) {
    this.width = width
    this.active = false
    this.x = -160
    this.y = 90
    this.lastFlight = -999
  }

  resize(width) {
    this.width = width
  }

  maybeFly(time) {
    if (this.active) return
    if (time - this.lastFlight > Cfg.reindeerInterval) this.start()
  }

  start() {
    this.active = true
    this.x = -160
    this.y = 70 + Math.random() * 70
  }

  update(delta) {
    if (!this.active) return
    this.x += this.width / Cfg.reindeerFlightDuration / 1000 * delta
    if (this.x > this.width + 160) {
      this.active = false
      this.lastFlight = performance.now() / 1000
    }
  }

  draw(ctx) {
    if (!this.active) return
    ctx.save()
    ctx.translate(this.x, this.y)
    ctx.strokeStyle = '#94572e'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-24, 0)
    ctx.lineTo(20, 0)
    ctx.stroke()

    ctx.fillStyle = '#94572e'
    ctx.beginPath()
    ctx.ellipse(0, -6, 20, 10, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#3dc766'
    ctx.fillRect(-8, -14, 16, 4)
    ctx.restore()
  }
}
