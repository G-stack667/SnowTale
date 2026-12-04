import { Cfg } from './config.js'

export class SnowballScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.balls = []
    this.snowmen = []
    this.dragged = null
    this.dragOffset = { x: 0, y: 0 }
  }

  resize(width, height) {
    this.width = width
    this.height = height
  }

  spawnAt(x, y) {
    if (this.balls.length >= Cfg.maxBalls) this.balls.shift()
    this.balls.push({
      x,
      y,
      r: Cfg.ballStartRadius,
      vx: 0,
      vy: 0,
      falling: true,
      dragging: false,
    })
  }

  pointerDown(x, y) {
    const hit = [...this.balls].reverse().find((ball) => Math.hypot(ball.x - x, ball.y - y) < ball.r + 8)
    if (!hit) return false
    this.dragged = hit
    hit.dragging = true
    hit.falling = false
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

  update(delta) {
    const dt = delta / 1000
    for (const ball of this.balls) {
      if (ball.dragging) continue

      ball.vy += Cfg.gravity * dt
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt

      const ground = this.height - 20
      if (ball.y + ball.r >= ground) {
        ball.y = ground - ball.r
        ball.vy = 0
        ball.vx *= 0.86
        ball.falling = false
      }

      if (ball.x < ball.r) {
        ball.x = ball.r
        ball.vx = Math.abs(ball.vx)
      }
      if (ball.x > this.width - ball.r) {
        ball.x = this.width - ball.r
        ball.vx = -Math.abs(ball.vx)
      }
    }

    this.mergeStacked()
  }

  mergeStacked() {
    if (this.balls.length < 3) return
    const ground = this.height - 20
    const stacked = this.balls
      .filter((ball) => Math.abs(ball.y + ball.r - ground) < 4)
      .sort((a, b) => a.x - b.x)

    for (let i = 0; i < stacked.length - 2; i += 1) {
      const [a, b, c] = [stacked[i], stacked[i + 1], stacked[i + 2]]
      const close = Math.hypot(a.x - b.x, a.y - b.y) < 24 && Math.hypot(b.x - c.x, b.y - c.y) < 24
      if (close) {
        this.balls = this.balls.filter((ball) => ball !== a && ball !== b && ball !== c)
        this.snowmen.push({ x: b.x, y: ground, age: 0 })
      }
    }
  }

  draw(ctx) {
    for (const ball of this.balls) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.beginPath()
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2)
      ctx.fill()
    }

    for (const snowman of this.snowmen ?? []) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.beginPath()
      ctx.arc(snowman.x, snowman.y - 26, 10, 0, Math.PI * 2)
      ctx.arc(snowman.x, snowman.y - 8, 14, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#e0313f'
      ctx.fillRect(snowman.x - 10, snowman.y - 20, 20, 4)
    }
  }
}
