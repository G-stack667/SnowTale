import { Cfg, Stats } from './config.js'

const rnd = (a, b) => a + Math.random() * (b - a)

export class SnowballScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.balls = []
    this.snowmen = []
    this.dragged = null
    this.dragOffset = { x: 0, y: 0 }
  }

  resize(width, height) { this.width = width; this.height = height }

  spawnAt(x, y, velocity = null, r = null) {
    if (!Cfg.snowballsEnabled) return
    if (this.balls.length >= Cfg.maxBalls) this.balls.shift()
    this.balls.push({
      x, y,
      r: r || Cfg.ballStartRadius,
      vx: velocity?.vx || 0,
      vy: velocity?.vy || 0,
      falling: true, dragging: false,
      specks: this.makeSpecks(),
      shooter: velocity?.shooter || null,
    })
  }

  spawnCannonBall(x, y, vx, vy, shooter) {
    this.spawnAt(x, y, { vx, vy, shooter }, 10.5)
  }

  addStackedPart(ball) {
    if (!Cfg.snowballsEnabled) return
    if (this.balls.length >= Cfg.maxBalls) this.balls.shift()
    this.balls.push({ ...ball, specks: this.makeSpecks(), shooter: null })
  }

  makeSpecks() {
    return Array.from({ length: 5 }, () => ({
      dx: Math.random() * 2 - 1, dy: Math.random() * 2 - 1, o: Math.random() * 0.35,
    }))
  }

  pointerDown(x, y) {
    const hit = [...this.balls].reverse().find((ball) => Math.hypot(ball.x - x, ball.y - y) < ball.r + 8)
    if (!hit) return false
    this.dragged = hit
    hit.dragging = true; hit.falling = false
    this.dragOffset = { x: hit.x - x, y: hit.y - y }
    return true
  }

  pointerMove(x, y) {
    if (!this.dragged) return
    this.dragged.x = Math.max(this.dragged.r, Math.min(this.width - this.dragged.r, x + this.dragOffset.x))
    this.dragged.y = Math.max(this.dragged.r, Math.min(this.height - 20, y + this.dragOffset.y))
  }

  pointerUp() {
    if (this.dragged) this.dragged.dragging = false
    this.dragged = null
  }

  update(delta, world = { trees: [], buddies: [], snowmen: [] }, effects = null, recipients = null) {
    if (!Cfg.snowballsEnabled) return
    const dt = Math.min(50, delta) / 1000
    const keep = []
    for (const ball of this.balls) {
      if (ball.dragging) { keep.push(ball); continue }
      ball.vy += Cfg.gravity * dt
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
      ball.r = Math.min(Cfg.ballMaxRadius, ball.r + dt * 0.35)
      const ground = this.height - 20
      if (ball.y + ball.r >= ground) {
        ball.y = ground - ball.r
        ball.vy = 0; ball.vx *= 0.86; ball.falling = false
      }
      if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) }
      if (ball.x > this.width - ball.r) { ball.x = this.width - ball.r; ball.vx = -Math.abs(ball.vx) }

      if (ball.shooter) {
        const hitTree = (world.trees || []).find((tree) => Math.abs(ball.x - tree.x) <= 28 * tree.scale && ball.y >= tree.y - 76 * tree.scale && ball.y <= tree.y + 8)
        const hitBuddy = (world.buddies || []).find((other) => other !== ball.shooter && !other.falling && Math.abs(ball.x - other.x) < 22 && Math.abs(ball.y - (other.y + 18)) < 26)
        if (hitTree) {
          if (effects) effects.burst(ball.x, ball.y, { hearts: false, count: 10 })
          hitTree.shake = 0.45
          continue
        }
        if (hitBuddy) {
          hitBuddy.vy = 200
          hitBuddy.falling = true
          if (effects) effects.burst(hitBuddy.x, hitBuddy.y + 30, { hearts: false, count: 10 })
          continue
        }
        const hitSnowman = (recipients?.snowmen || world.snowmen || []).find((snowman) => Math.abs(ball.x - snowman.x) < 22 && Math.abs(ball.y - snowman.y) < 34)
        if (hitSnowman) {
          this.snowmen = this.snowmen.filter((snowman) => snowman !== hitSnowman)
          if (effects) effects.firework(hitSnowman.x, hitSnowman.y - 18)
          for (let i = 0; i < 6; i += 1) {
            this.balls.push({
              x: hitSnowman.x + rnd(-8, 8),
              y: hitSnowman.y + rnd(-24, -8),
              r: rnd(5, 8),
              vx: rnd(-120, 120),
              vy: rnd(90, 210),
              falling: true,
              dragging: false,
              specks: this.makeSpecks(),
              shooter: null,
            })
          }
          continue
        }
      }
      keep.push(ball)
    }
    this.balls = keep
    this.mergeStacked()
  }

  mergeStacked() {
    if (this.balls.length < 3) return
    const ground = this.height - 20
    const stacked = this.balls.filter((ball) => Math.abs(ball.y + ball.r - ground) < 5).sort((a, b) => a.x - b.x)
    for (let i = 0; i < stacked.length - 2; i += 1) {
      const [a, b, c] = [stacked[i], stacked[i + 1], stacked[i + 2]]
      const sizes = [a.r, b.r, c.r]
      const sizeOk = Math.max(...sizes) <= Math.min(...sizes) * 1.45
      const close = Math.hypot(a.x - b.x, a.y - b.y) < 25 && Math.hypot(b.x - c.x, b.y - c.y) < 25
      if (sizeOk && close) {
        this.balls = this.balls.filter((ball) => ball !== a && ball !== b && ball !== c)
        this.snowmen.push({ x: b.x, y: ground, age: 0, wobble: 0, scarf: Math.floor(Math.random() * 3) })
        Stats.addSnowman()
      }
    }
  }

  updateSnowmen(delta) {
    const dt = Math.min(50, delta) / 1000
    for (const snowman of this.snowmen) {
      snowman.age += dt
      snowman.wobble = Math.max(0, (snowman.wobble || 0) - dt)
    }
  }

  draw(ctx) {
    for (const ball of this.balls) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill()
      for (const speck of ball.specks) {
        ctx.fillStyle = 'rgba(180,205,230,0.35)'
        ctx.beginPath(); ctx.arc(ball.x + speck.dx * ball.r * 0.6, ball.y + speck.dy * ball.r * 0.6, 1.1, 0, Math.PI * 2); ctx.fill()
      }
    }
    for (const snowman of this.snowmen ?? []) drawSnowman(ctx, snowman)
  }
}

function drawSnowman(ctx, snowman) {
  const wobble = snowman.wobble > 0 ? Math.sin(snowman.wobble * 24) * 2 : 0
  const scarves = ['#e0313f', '#2f9e57', '#4269d8']
  ctx.save()
  ctx.translate(snowman.x + wobble, snowman.y)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(0, -26, 10, 0, Math.PI * 2)
  ctx.arc(0, -8, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = scarves[snowman.scarf || 0]
  ctx.fillRect(-10, -20, 20, 4)
  ctx.fillRect(4, -18, 4, 10)
  ctx.fillStyle = '#20242e'
  ctx.beginPath(); ctx.arc(-3, -28, 1.2, 0, Math.PI * 2); ctx.arc(3, -28, 1.2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#f28c28'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(7, -24); ctx.lineTo(0, -23); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-18, -16); ctx.moveTo(10, -10); ctx.lineTo(18, -16); ctx.stroke()
  ctx.restore()
}
