import { Cfg } from './config.js'

const GROUND_PADDING = 56
const rnd = (a, b) => a + Math.random() * (b - a)

const PARACHUTE_SKILL = {
  start: 120,
  min: 42,
  factor: 0.42,
}
const CANNON_COOLDOWN = 11
const CANNON_LINGER = 2.8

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
          tapCount: 0,
          lastTapT: -99,
          parachute: false,
          attachedWall: 0,
          vx: 0,
          vy: 0,
          falling: false,
          wallCooldown: 6,
          cannonUntil: -10,
          lastShotT: -10,
          cannonTarget: null,
          reactionParticles: [],
          ladder: null,
        })
      }
    })
  }

  pointerDown(x, y) {
    const hit = [...this.buddies].reverse().find((b) => Math.hypot(b.x - x, b.y - y) < 30)
    if (!hit) return false
    this.dragged = hit
    this.dragOffset = { x: hit.x - x, y: hit.y - y }
    this.dragStart = { x, y }
    hit.parachute = false
    hit.attachedWall = 0
    hit.falling = false
    hit.vx = 0; hit.vy = 0
    return true
  }

  pointerMove(x, y) {
    if (!this.dragged) return
    this.dragged.x = Math.max(24, Math.min(this.width - 24, x + this.dragOffset.x))
    this.dragged.y = Math.max(24, Math.min(this.height - GROUND_PADDING, y + this.dragOffset.y))
  }

  pointerUp(x, y, time, effects) {
    const buddy = this.dragged
    this.dragged = null
    if (!buddy) return
    const moved = this.dragStart ? Math.hypot(x - this.dragStart.x, y - this.dragStart.y) : 0
    if (moved < 8) {
      this.triggerReaction(buddy, time, effects)
      return
    }
    if ((buddy.x <= 68 || buddy.x >= this.width - 68) && buddy.y > 60) {
      this.attachWall(buddy, buddy.x < this.width * 0.5 ? -1 : 1)
      return
    }
    buddy.falling = true
    buddy.vx = Math.max(-950, Math.min(950, (buddy.x - (this.dragStart?.x || buddy.x)) * 0.62))
    buddy.vy = Math.max(-550, Math.min(880, (buddy.y - (this.dragStart?.y || buddy.y)) * 0.62))
    buddy.action = 'fall'
  }

  triggerReaction(buddy, time, effects) {
    if (time - buddy.lastTapT < 2.0) buddy.tapCount += 1
    else buddy.tapCount = 1
    buddy.lastTapT = time
    if (buddy.tapCount >= 3) {
      buddy.tapCount = 0
      effects.firework(buddy.x, buddy.y + 52)
      for (const peer of this.buddies) {
        if (peer.vy <= 1) { peer.vy = 240; peer.falling = true }
        effects.burst(peer.x, peer.y + 26, { hearts: true })
      }
      return
    }
    buddy.reaction = (buddy.reaction + 1) % 3
    buddy.timer = 0.7
    if (buddy.reaction === 0) {
      if (buddy.vy <= 1) { buddy.vy = 260; buddy.falling = true }
      effects.burst(buddy.x, buddy.y + 26, { hearts: true })
    } else if (buddy.reaction === 1) {
      effects.burst(buddy.x, buddy.y + 14, { hearts: false, count: 10 })
    } else {
      if (buddy.vy <= 1) { buddy.vy = 195; buddy.falling = true }
      this.tossBall(buddy)
      effects.burst(buddy.x, buddy.y + 28, { hearts: true })
    }
  }

  attachWall(buddy, side) {
    buddy.parachute = false
    buddy.attachedWall = side
    buddy.x = side < 0 ? 16 : this.width - 16
    buddy.wallCooldown = 6
    buddy.action = 'wall'
  }

  tossBall(buddy) {
    buddy.dir = buddy.dir || 1
    const targetX = buddy.x + buddy.dir * rnd(130, 240)
    if (this.onTossBall) this.onTossBall({ x: buddy.x + buddy.dir * 14, y: buddy.y + 18, vx: buddy.dir * rnd(150, 240), vy: rnd(190, 270), shooter: buddy, r: rnd(7, 10.5) })
    buddy.tossTarget = targetX
  }

  fireCannon(buddy, target, effects) {
    buddy.dir = target.x >= buddy.x ? 1 : -1
    buddy.lastShotT = performance.now() / 1000
    buddy.cannonUntil = buddy.lastShotT + CANNON_LINGER
    buddy.cannonTarget = target
    if (this.onTossBall) {
      const dx = target.x - (buddy.x + buddy.dir * 26)
      const flightT = Math.max(0.55, Math.min(0.95, Math.abs(dx) / 480 + 0.28))
      this.onTossBall({
        x: buddy.x + buddy.dir * 26,
        y: buddy.y + 11,
        vx: dx / flightT,
        vy: (target.y - buddy.y - 11 + 0.5 * Cfg.gravity * flightT * flightT) / flightT,
        shooter: buddy,
        r: 10.5,
      })
    }
    effects.burst(buddy.x + buddy.dir * 26, buddy.y + 16, { hearts: false, count: 10 })
  }

  update(delta, time, effects) {
    const dt = Math.min(50, delta) / 1000
    const ground = this.height - GROUND_PADDING
    for (const buddy of this.buddies) {
      if (buddy === this.dragged) continue
      buddy.wobble += dt * 4
      buddy.timer -= dt
      buddy.wallCooldown -= dt

      if (buddy.attachedWall) {
        buddy.bodyY = 0
        if (buddy.wallCooldown <= 0) {
          const side = buddy.attachedWall
          buddy.attachedWall = 0
          buddy.falling = true
          buddy.vx = side < 0 ? 90 : -90
          buddy.vy = 80
          buddy.action = 'fall'
        }
        continue
      }

      if (buddy.falling) {
        buddy.vy -= Cfg.gravity * 0.72 * dt
        buddy.x += buddy.vx * dt
        buddy.y += buddy.vy * dt
        if (buddy.y >= ground) {
          buddy.y = ground
          buddy.falling = false
          buddy.vx = 0; buddy.vy = 0
          buddy.action = 'stroll'
          buddy.parachute = false
        }
        if (buddy.vy < -PARACHUTE_SKILL.start && !buddy.parachute) {
          buddy.parachute = true
          effects.burst(buddy.x, buddy.y + 38, { hearts: false, count: 10 })
        }
        if (buddy.parachute) buddy.vy = Math.max(buddy.vy, -PARACHUTE_SKILL.min)
        if (buddy.x <= 18 || buddy.x >= this.width - 18) {
          this.attachWall(buddy, buddy.x < this.width * 0.5 ? -1 : 1)
        }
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
  if (buddy.parachute) drawParachute(ctx, buddy.dir)
  ctx.scale(buddy.dir, 1)
  const m = buddy.meta

  if (buddy.kind === 0) drawPuppy(ctx, m)
  else if (buddy.kind === 1) drawPenguin(ctx, m)
  else if (buddy.kind === 2) drawReindeer(ctx, m)
  else if (buddy.kind === 3) drawGingerbread(ctx, m)
  else if (buddy.kind === 4) drawPolarBear(ctx, m)
  else drawElf(ctx, m)

  if (performance.now() / 1000 < buddy.cannonUntil) drawCannon(ctx, buddy)
  ctx.restore()
}

function drawParachute(ctx, dir) {
  ctx.strokeStyle = '#fff3e6'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(-4, -8); ctx.moveTo(12, -24); ctx.lineTo(4, -8); ctx.stroke()
  ctx.fillStyle = '#d92638'
  ctx.beginPath(); ctx.arc(0, -24, 14, Math.PI, 0); ctx.fill()
  ctx.fillStyle = '#fff3e6'
  ctx.beginPath(); ctx.arc(0, -24, 7, Math.PI, 0); ctx.fill()
}

function drawCannon(ctx, buddy) {
  const aim = 0.42
  ctx.save()
  ctx.translate(buddy.dir * 26, 11)
  ctx.rotate(buddy.dir * aim)
  ctx.fillStyle = '#d62430'; ctx.strokeStyle = '#ffcc47'; ctx.lineWidth = 1.4
  ctx.beginPath(); ctx.roundRect(-6, -5.5, 24, 11, 3); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#ffcc47'; ctx.beginPath(); ctx.roundRect(13.5, -7, 5, 14, 2); ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#70421f'; ctx.strokeStyle = '#ffcc47'; ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.arc(buddy.dir * 24, 7.5, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#ffcc47'; ctx.beginPath(); ctx.arc(buddy.dir * 24, 7.5, 2.5, 0, Math.PI * 2); ctx.fill()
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
