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
      falling: true, dragging: false, below: null,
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
    return Array.from({ length: 30 }, () => ({
      dx: Math.random() * 2 - 1, dy: Math.random() * 2 - 1, d: 3 + Math.random() * 5, o: 0.25 + Math.random() * 0.30,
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
              below: null,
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
    const loose = this.balls.filter((ball) => !ball.below && Math.abs(ball.y + ball.r - ground) < 5)
    const bases = loose.sort((a, b) => a.x - b.x)
    for (const base of bases) {
      const first = this.balls.find((ball) => ball.below === base)
      const second = first ? this.balls.find((ball) => ball.below === first) : null
      if (first && second) {
        this.balls = this.balls.filter((ball) => ball !== base && ball !== first && ball !== second)
        this.snowmen.push({ x: base.x, y: ground, baseR: base.r, bodyR: first.r, headR: second.r, age: 0, wobble: 0, scarf: 0 })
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
      const ballGrad = ctx.createRadialGradient(ball.x - ball.r * 0.22, ball.y - ball.r * 0.22, ball.r * 0.08, ball.x, ball.y, ball.r)
      ballGrad.addColorStop(0, '#ffffff')
      ballGrad.addColorStop(0.58, '#f4f8ff')
      ballGrad.addColorStop(1, '#c6d5ee')
      ctx.fillStyle = ballGrad
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill()
      for (const speck of ball.specks) {
        ctx.fillStyle = `rgba(168,186,222,${speck.o})`
        ctx.beginPath(); ctx.arc(ball.x + speck.dx * ball.r * 0.72, ball.y + speck.dy * ball.r * 0.72, speck.d / 16, 0, Math.PI * 2); ctx.fill()
      }
    }
    for (const snowman of this.snowmen ?? []) drawSnowman(ctx, snowman)
  }
}

function drawSnowman(ctx, snowman) {
  const wobble = snowman.wobble > 0 ? Math.sin(snowman.wobble * 24) * 2 : 0
  const B = snowman.baseR || 19
  const bodyR = snowman.bodyR || 14
  const R = snowman.headR || 10
  const baseY = B
  const bodyY = B + bodyR
  const headY = bodyY + bodyR + R
  const red = '#d1292e'
  const hatDark = '#242424'
  const brown = '#6b4729'
  ctx.save()
  ctx.translate(snowman.x + wobble, snowman.y)
  ctx.scale(1, -1)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath(); ctx.arc(0, baseY, B, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(0, bodyY, bodyR, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(0, headY, R, 0, Math.PI * 2); ctx.fill()

  ctx.fillStyle = '#141414'
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath(); ctx.arc(0, bodyY + B * (0.35 - 0.33 * k), Math.max(0.8, B * 0.07), 0, Math.PI * 2); ctx.fill()
  }
  ctx.strokeStyle = brown
  ctx.lineWidth = Math.max(1.2, B * 0.09)
  ctx.lineCap = 'round'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(sx * B * 0.85, bodyY + B * 0.15)
    ctx.lineTo(sx * B * 1.75, bodyY + B * 0.65)
    ctx.moveTo(sx * B * 1.4, bodyY + B * 0.45)
    ctx.lineTo(sx * B * 1.55, bodyY + B * 0.85)
    ctx.stroke()
  }

  ctx.fillStyle = '#141414'
  ctx.beginPath(); ctx.arc(-R * 0.3, headY + R * 0.22, Math.max(1, R * 0.09), 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(R * 0.3, headY + R * 0.22, Math.max(1, R * 0.09), 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#f58521'
  ctx.beginPath()
  ctx.moveTo(R * 0.02, headY + R * 0.06)
  ctx.lineTo(R * 0.75, headY - R * 0.04)
  ctx.lineTo(R * 0.02, headY - R * 0.12)
  ctx.closePath(); ctx.fill()
  for (let k = 0; k < 5; k += 1) {
    const a = Math.PI * (1.2 + 0.15 * k)
    ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.42, headY + Math.sin(a) * R * 0.42 - R * 0.05, Math.max(0.7, R * 0.05), 0, Math.PI * 2); ctx.fill()
  }
  ctx.fillStyle = red
  ctx.beginPath(); ctx.roundRect(-R * 0.85, headY - R * 0.98, R * 1.7, R * 0.3, R * 0.12); ctx.fill()
  ctx.save(); ctx.translate(R * 0.3, headY - R * 1.55); ctx.rotate(-0.15); ctx.beginPath(); ctx.roundRect(0, 0, R * 0.28, R * 0.7, R * 0.08); ctx.fill(); ctx.restore()

  ctx.fillStyle = hatDark
  ctx.beginPath(); ctx.roundRect(-R * 0.775, headY + R * 0.88 - R * 0.11, R * 1.55, Math.max(2.2, R * 0.22), R * 0.08); ctx.fill()
  ctx.beginPath(); ctx.roundRect(-R * 0.5, headY + R * 0.88, R, R * 0.85, R * 0.1); ctx.fill()
  ctx.fillStyle = red
  ctx.beginPath(); ctx.roundRect(-R * 0.51, headY + R * 1.03 - Math.max(1.6, R * 0.18) / 2, R * 1.02, Math.max(1.6, R * 0.18), 0); ctx.fill()
  ctx.restore()
}
