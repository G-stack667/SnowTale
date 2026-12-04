import { Cfg } from './config.js'

const GROUND_PADDING = 56
const rnd = (a, b) => a + Math.random() * (b - a)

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
    for (const buddy of this.buddies) buddy.y = Math.min(buddy.y, height - GROUND_PADDING)
  }

  spawn() {
    this.buddies = []
    if (!Cfg.dockBuddyEnabled) return
    Cfg.buddyCounts.forEach((count, index) => {
      const meta = Cfg.buddies[index]
      for (let nth = 0; nth < Math.max(0, Math.min(3, count)); nth += 1) {
        const side = index % 2 === 0 ? -1 : 1
        const x = side < 0 ? this.width * (0.18 + nth * 0.08) : this.width * (0.82 - nth * 0.08)
        this.buddies.push({
          kind: index,
          meta,
          x,
          y: this.height - GROUND_PADDING - nth * 10,
          vx: 0,
          dir: nth % 2 === 0 ? side : -side,
          speed: meta.speed + rnd(-4, 5),
          wobble: Math.random() * Math.PI * 2,
          action: 'stroll',
          timer: rnd(0.3, 1.2),
          reaction: 0,
          parachute: false,
          attachedWall: 0,
        })
      }
    })
  }

  pointerDown(x, y) {
    const hit = [...this.buddies].reverse().find((b) => Math.hypot(b.x - x, b.y - y) < 30)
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
    if (this.dragged) this.dragged.action = 'stroll'
    this.dragged = null
  }

  triggerReaction(buddy) {
    buddy.reaction = (buddy.reaction + 1) % 3
    buddy.timer = 0.7
  }

  update(delta, time) {
    const dt = Math.min(50, delta) / 1000
    for (const buddy of this.buddies) {
      if (buddy === this.dragged) continue
      buddy.wobble += dt * 4
      buddy.timer -= dt

      if (buddy.attachedWall) {
        buddy.bodyY = 0
        continue
      }

      if (buddy.action === 'stroll') {
        buddy.x += buddy.dir * buddy.speed * dt
        if (buddy.x < 36) { buddy.x = 36; buddy.dir = 1 }
        if (buddy.x > this.width - 36) { buddy.x = this.width - 36; buddy.dir = -1 }
        if (buddy.timer <= 0) {
          const roll = Math.random()
          buddy.action = roll < 0.42 ? 'idle' : roll < 0.62 ? 'hop' : 'stroll'
          buddy.timer = rnd(0.5, 1.4)
        }
      } else if (buddy.action === 'idle') {
        buddy.bodyY = Math.abs(Math.sin(time * 3.2 + buddy.kind)) * 1.0
        if (buddy.timer <= 0) { buddy.action = 'stroll'; buddy.speed = rnd(36, 58); buddy.timer = rnd(0.5, 1.2) }
      } else if (buddy.action === 'hop') {
        buddy.bodyY = Math.abs(Math.sin(time * 7.5)) * 3.0
        if (buddy.timer <= 0) buddy.action = 'stroll'
      } else {
        buddy.bodyY = Math.abs(Math.sin(time * 12)) * 2.5
        if (buddy.timer <= 0) buddy.action = 'stroll'
      }
    }
  }

  draw(ctx) {
    for (const buddy of this.buddies) drawBuddy(ctx, buddy)
  }
}

function drawBuddy(ctx, buddy) {
  const bounce = Math.sin(buddy.wobble) * 2 + (buddy.bodyY || 0)
  ctx.save()
  ctx.translate(buddy.x, buddy.y + bounce)
  ctx.scale(buddy.dir, 1)
  const m = buddy.meta

  if (buddy.kind === 0) drawPuppy(ctx, m)
  else if (buddy.kind === 1) drawPenguin(ctx, m)
  else if (buddy.kind === 2) drawReindeer(ctx, m)
  else if (buddy.kind === 3) drawGingerbread(ctx, m)
  else if (buddy.kind === 4) drawPolarBear(ctx, m)
  else drawElf(ctx, m)

  ctx.restore()
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
}

function face(ctx, eyeX, eyeY, skin) {
  ctx.fillStyle = '#20242e'
  circle(ctx, eyeX, eyeY, 1.7, '#20242e')
  circle(ctx, eyeX - 6, eyeY, 1.7, '#20242e')
  circle(ctx, eyeX - 2, eyeY + 3, 1.4, '#3a2a24')
  ctx.strokeStyle = skin
  ctx.lineWidth = 1
}

function drawPuppy(ctx, m) {
  ellipse(ctx, -11, 13, 4.2, 6, m.shade)
  ellipse(ctx, -6, 3, 4, 4, m.shade); ellipse(ctx, 6, 3, 4, 4, m.shade)
  ellipse(ctx, -1, 10, 11, 8.5, m.fur)
  circle(ctx, 3, 24, 8, m.fur)
  ellipse(ctx, -3, 25, 4, 6, m.shade); ellipse(ctx, 9, 25, 4, 6, m.shade)
  face(ctx, 5, 23, m.fur)
  ctx.fillStyle = m.red; ctx.fillRect(-8, 15, 17, 5)
  ctx.save(); ctx.translate(-4, 12); ctx.rotate(0.22); ctx.fillStyle = m.green; ctx.fillRect(-2, -1, 4.5, 9); ctx.restore()
  ctx.fillStyle = m.red
  ctx.beginPath(); ctx.moveTo(-7, 32); ctx.quadraticCurveTo(-9, 44, 7, 32); ctx.closePath(); ctx.fill()
}

function drawPenguin(ctx, m) {
  ellipse(ctx, -4, 2, 4, 2, m.orange); ellipse(ctx, 6, 2, 4, 2, m.orange)
  ellipse(ctx, 0, 15, 12, 13, m.fur)
  ellipse(ctx, 2, 13, 8, 9, m.white)
  circle(ctx, 1, 29, 8.5, m.fur)
  ellipse(ctx, -2, 30, 5, 6, m.white)
  face(ctx, 3, 27, m.orange)
  circle(ctx, 0, 30, 2, m.orange)
  ctx.fillStyle = m.red; ctx.fillRect(-8, 22, 19, 4.5)
  ctx.fillStyle = m.gold; ctx.fillRect(-4, 17, 4.5, 8)
}

function drawReindeer(ctx, m) {
  circle(ctx, -11, 13, 4.2, m.cream)
  ellipse(ctx, -6, 3, 3, 3.2, m.shade); ellipse(ctx, 6, 3, 3, 3.2, m.shade)
  ellipse(ctx, -1, 11, 11.5, 8.5, m.fur)
  ellipse(ctx, 1, 9, 6.5, 4.5, m.cream)
  circle(ctx, 3, 25, 8, m.fur)
  face(ctx, 5, 23, m.cream)
  circle(ctx, 7, 27, 3.4, m.cream)
  ctx.strokeStyle = m.shade; ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(0, 31); ctx.lineTo(-5, 38); ctx.moveTo(0, 31); ctx.lineTo(5, 38); ctx.stroke()
  ctx.fillStyle = m.green; ctx.fillRect(-7, 18, 15, 4)
  circle(ctx, 7, 15.5, 3, m.gold)
}

function drawGingerbread(ctx, m) {
  ellipse(ctx, -5, 4, 4, 3.5, m.fur); ellipse(ctx, 5, 4, 4, 3.5, m.fur)
  ellipse(ctx, 0, 12, 10.5, 9.5, m.fur)
  circle(ctx, 1, 27, 8.5, m.fur)
  face(ctx, 3, 25, m.white)
  circle(ctx, 2, 14, 2.2, m.red); circle(ctx, 2, 8.5, 2.2, m.green)
  ellipse(ctx, 2, 19, 5, 2.5, m.green); circle(ctx, 2, 19, 2, m.red)
  ctx.strokeStyle = m.white; ctx.lineWidth = 2; ctx.strokeRect(-7, 12, 14, 2)
}

function drawPolarBear(ctx, m) {
  circle(ctx, -11, 12, 4.5, m.shade)
  ellipse(ctx, -6, 3.5, 4.5, 3.2, m.shade); ellipse(ctx, 6, 3.5, 4.5, 3.2, m.fur)
  ellipse(ctx, 0, 11, 12, 9.5, m.fur)
  circle(ctx, 2, 26, 9, m.fur)
  circle(ctx, -3, 30, 2.6, m.fur); circle(ctx, 7, 30, 2.6, m.fur)
  face(ctx, 4, 24, m.fur)
  circle(ctx, 2, 28, 1.8, '#3a2a24')
  ctx.fillStyle = m.red; ctx.fillRect(-8, 19, 19, 5)
  ctx.save(); ctx.translate(-4, 16); ctx.rotate(0.18); ctx.fillStyle = m.green; ctx.fillRect(-2, -1, 4, 8); ctx.restore()
}

function drawElf(ctx, m) {
  ellipse(ctx, -4.5, 2.5, 4, 2.2, m.boots); ellipse(ctx, 5.5, 2.5, 4.2, 2.2, m.boots)
  ctx.fillStyle = m.fur
  ctx.beginPath(); ctx.moveTo(-8, 20); ctx.lineTo(8, 20); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = m.shade; ctx.fillRect(-7, 11, 17, 3.2)
  circle(ctx, 1.5, 11, 2.1, m.gold)
  ellipse(ctx, 0, 19, 9, 3, m.red)
  circle(ctx, 0, 27, 8, m.skin)
  face(ctx, 2, 25, m.skin)
  ctx.fillStyle = m.red
  ctx.beginPath(); ctx.moveTo(-7, 32); ctx.lineTo(0, 42); ctx.lineTo(7, 32); ctx.closePath(); ctx.fill()
  circle(ctx, 0, 32, 2, m.gold)
}
