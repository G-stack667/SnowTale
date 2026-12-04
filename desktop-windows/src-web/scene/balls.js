import { Cfg, Stats } from './config.js'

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

  update(delta, world = { trees: [], buddies: [] }, effects = null) {
    if (!Cfg.snowballsEnabled) return
    const dt = Math.min(50, delta) / 1000
    const keep = []
    for (const ball of this.balls) {
      if (ball.dragging) { keep.push(ball); continue }
      ball.vy += Cfg.gravity * dt
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt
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
      const close = Math.hypot(a.x - b.x, a.y - b.y) < 25 && Math.hypot(b.x - c.x, b.y - c.y) < 25
      if (close) {
        this.balls = this.balls.filter((ball) => ball !== a && ball !== b && ball !== c)
        this.snowmen.push({ x: b.x, y: ground, age: 0 })
        Stats.addSnowman()
      }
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
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(snowman.x, snowman.y - 26, 10, 0, Math.PI * 2)
  ctx.arc(snowman.x, snowman.y - 8, 14, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e0313f'; ctx.fillRect(snowman.x - 10, snowman.y - 20, 20, 4)
  ctx.fillStyle = '#20242e'
  ctx.beginPath(); ctx.arc(snowman.x - 3, snowman.y - 28, 1.2, 0, Math.PI * 2); ctx.arc(snowman.x + 3, snowman.y - 28, 1.2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#f28c28'; ctx.beginPath(); ctx.moveTo(snowman.x, snowman.y - 26); ctx.lineTo(snowman.x + 7, snowman.y - 24); ctx.lineTo(snowman.x, snowman.y - 23); ctx.closePath(); ctx.fill()
}
