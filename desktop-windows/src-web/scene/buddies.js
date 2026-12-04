import { Cfg } from './config.js'

const GROUND_PADDING = 56

export class BuddyScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.buddies = []
    this.dragged = null
    this.dragOffset = { x: 0, y: 0 }
    this.spawn()
  }

  resize(width, height) {
    this.width = width
    this.height = height
    for (const buddy of this.buddies) {
      buddy.y = Math.min(buddy.y, height - GROUND_PADDING)
    }
  }

  spawn() {
    this.buddies = []
    Cfg.buddyCounts.forEach((count, index) => {
      const meta = Cfg.buddies[index]
      for (let nth = 0; nth < Math.max(0, Math.min(3, count)); nth += 1) {
        const side = index % 2 === 0 ? -1 : 1
        const x = side < 0
          ? this.width * (0.18 + nth * 0.08)
          : this.width * (0.82 - nth * 0.08)
        this.buddies.push({
          kind: meta.id,
          label: meta.label,
          color: meta.color,
          x,
          y: this.height - GROUND_PADDING - nth * 10,
          vx: 0,
          dir: nth % 2 === 0 ? side : -side,
          speed: meta.speed + Math.random() * 8 - 4,
          wobble: Math.random() * Math.PI * 2,
        })
      }
    })
  }

  pointerDown(x, y) {
    const hit = [...this.buddies].reverse().find((b) => Math.hypot(b.x - x, b.y - y) < 28)
    if (!hit) return false
    this.dragged = hit
    this.dragOffset = { x: hit.x - x, y: hit.y - y }
    return true
  }

  pointerMove(x, y) {
    if (!this.dragged) return
    this.dragged.x = Math.max(24, Math.min(this.width - 24, x + this.dragOffset.x))
    this.dragged.y = Math.max(24, Math.min(this.height - GROUND_PADDING, y + this.dragOffset.y))
  }

  pointerUp() {
    this.dragged = null
  }

  update(delta, time) {
    const dt = delta / 1000
    for (const buddy of this.buddies) {
      if (buddy === this.dragged) continue

      buddy.wobble += dt * 4
      buddy.x += buddy.dir * buddy.speed * dt
      if (buddy.x < 36) {
        buddy.x = 36
        buddy.dir = 1
      }
      if (buddy.x > this.width - 36) {
        buddy.x = this.width - 36
        buddy.dir = -1
      }
    }
  }

  draw(ctx) {
    for (const buddy of this.buddies) {
      const bounce = Math.sin(buddy.wobble) * 2
      ctx.save()
      ctx.translate(buddy.x, buddy.y + bounce)
      ctx.scale(buddy.dir, 1)

      ctx.fillStyle = buddy.color
      ctx.beginPath()
      ctx.ellipse(0, 0, 15, 18, 0, 0, Math.PI * 2)
      ctx.fill()

      ctx.beginPath()
      ctx.arc(2, -19, 12, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#20242e'
      ctx.beginPath()
      ctx.arc(5, -21, 1.6, 0, Math.PI * 2)
      ctx.arc(-2, -21, 1.6, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#e0313f'
      ctx.fillRect(-10, -6, 20, 5)

      ctx.restore()
    }
  }
}
