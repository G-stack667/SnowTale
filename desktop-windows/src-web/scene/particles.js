const rnd = (a, b) => a + Math.random() * (b - a)

export class ParticleScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.particles = []
    this.rings = []
  }

  resize(width, height) { this.width = width; this.height = height }

  burst(x, y, { hearts = true, count = 8, palette = null } = {}) {
    const colors = palette || ['#ffe16b', '#ff7096', '#fff6e8']
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + rnd(-0.2, 0.2)
      const dist = rnd(22, 46)
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * dist,
        vy: Math.abs(Math.sin(angle)) * dist + 14,
        age: 0,
        life: rnd(0.38, 0.58),
        size: rnd(2.2, 4.0),
        color: colors[i % colors.length],
        heart: hearts && i % 2 === 0,
        star: hearts && i % 4 === 0,
      })
    }
  }

  firework(x, y) {
    const palette = ['#e0313f', '#ffc747', '#42d887', '#72c4ff']
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2 + rnd(-0.1, 0.1)
      const dist = rnd(42, 76)
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * dist,
        vy: Math.sin(angle) * dist,
        age: 0,
        life: rnd(0.55, 0.72),
        size: rnd(2.2, 3.8),
        color: palette[i % palette.length],
        heart: false,
        star: false,
      })
    }
  }

  ring(x, y) {
    this.rings.push({ x, y, age: 0, life: 0.85, r: 16 })
  }

  update(delta) {
    const dt = Math.min(50, delta) / 1000
    for (const p of this.particles) {
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 34 * dt
      p.vx *= 0.985
    }
    this.particles = this.particles.filter((p) => p.age < p.life)
    for (const ring of this.rings) ring.age += dt
    this.rings = this.rings.filter((ring) => ring.age < ring.life)
  }

  draw(ctx) {
    for (const ring of this.rings) {
      const t = ring.age / ring.life
      ctx.save()
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = 'rgba(92,239,200,0.88)'
      ctx.lineWidth = 3
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r + t * 72, 0, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    for (const p of this.particles) {
      const t = p.age / p.life
      ctx.save()
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.fillStyle = p.color
      if (p.star) drawStar(ctx, p.x, p.y, p.size + 2)
      else if (p.heart) drawHeart(ctx, p.x, p.y, p.size)
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill() }
      ctx.restore()
    }
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.45
    const px = x + Math.cos(a) * rr
    const py = y + Math.sin(a) * rr
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  }
  ctx.closePath(); ctx.fill()
}

function drawHeart(ctx, x, y, s) {
  ctx.beginPath()
  ctx.moveTo(x, y + s)
  ctx.bezierCurveTo(x - s * 1.2, y, x - s * 0.6, y - s, x, y - s * 0.35)
  ctx.bezierCurveTo(x + s * 0.6, y - s, x + s * 1.2, y, x, y + s)
  ctx.fill()
}
