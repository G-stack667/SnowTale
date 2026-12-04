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
    this.onGiftReached = null
    this.onTossBall = null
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
    let total = Cfg.buddyCounts.reduce((a, b) => a + b, 0)
    if (total === 0) Cfg.buddyCounts = [1, 1, 1, 1, 1, 1]
    Cfg.buddyCounts.forEach((count, index) => {
      const meta = Cfg.buddies[index]
      const prefersDock = [0, 1, 5].includes(index)
      const maxCount = Math.min(3, count, Math.max(0, 14 - this.buddies.length))
      for (let nth = 0; nth < maxCount; nth += 1) {
        const side = (index === 0 || index === 2 || (index === 4 && nth % 2 === 0)) ? -1 : 1
        let x
        let y
        if (prefersDock) {
          const baseFrac = index === 0 ? 0.2 : index === 5 ? 0.5 : 0.8
          const jitter = nth * (index === 1 ? -0.1 : 0.1) + rnd(-0.06, 0.06)
          const frac = Math.max(0.08, Math.min(0.92, baseFrac + jitter))
          x = this.width * (0.24 + 0.52 * frac)
          y = this.height - GROUND_PADDING
        } else {
          const offset = nth * 34 + rnd(0, 22)
          x = side < 0 ? Math.min(this.width * 0.42, 68 + offset) : Math.max(this.width * 0.58, this.width - 68 - offset)
          y = this.height - GROUND_PADDING
        }
        const dir = nth % 2 === 0 ? (side < 0 ? 1 : -1) : (side < 0 ? -1 : 1)
        this.buddies.push({
          kind: index,
          meta,
          x,
          y,
          vx: 0,
          dir,
          speed: meta.speed + rnd(-4, 5),
          prefersDock,
          groundSide: side,
          wobble: Math.random() * Math.PI * 2,
          action: 'stroll',
          timer: rnd(0.3, 1.2),
          reaction: 0,
          tapCount: 0,
          lastTapT: -99,
          parachute: false,
          attachedWall: 0,
          vy: 0,
          falling: false,
          wallCooldown: 6,
          cannonUntil: -10,
          lastShotT: -10,
          cannonTarget: null,
          reactionParticles: [],
          ladder: null,
          ladderProgress: -1,
          ladderStart: { x: 0, y: 0 },
          ladderEnd: { x: 0, y: 0 },
          ladderCooldown: 2,
          cannonCooldown: 11,
          peerCooldown: 5,
          treeCooldown: 2,
          snowmanCooldown: 5,
          rushingGift: null,
          bodyRotation: 0,
          squash: 1,
          heldGift: null,
        })
      }
    })
  }

  pointerDown(x, y) {
    const hit = [...this.buddies].reverse().find((b) => {
      const cx = b.attachedWall !== 0 ? (b.attachedWall < 0 ? b.x + 22 : b.x - 22) : b.x
      const cy = b.attachedWall !== 0 ? b.y : b.y + 22
      return Math.hypot(cx - x, cy - y) <= 34
    })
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
    if (buddy.reaction === 0) buddy.bodyRotation = Math.PI * 2
    if (buddy.reaction === 1) buddy.squash = 0.72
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

  buildTinySnowman(buddy) {
    if (!Cfg.snowballsEnabled || !this.onTossBall) return
    const bx = Math.max(24, Math.min(this.width - 24, buddy.x + buddy.dir * 24))
    const radii = [19, 14, 10]
    let under = null
    radii.forEach((r, index) => {
      const y = under ? under.y + under.r + r * 0.82 : this.height - GROUND_PADDING - r
      const ball = { x: bx, y, r, vx: 0, vy: 0, falling: false, dragging: false, below: under, snowmanPart: true }
      under = ball
      this.onTossBall?.({ x: ball.x, y: ball.y, vx: 0, vy: 0, shooter: buddy, r })
    })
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

  update(delta, time, effects, world = { gifts: [], trees: [], balls: [], snowmen: [] }) {
    const dt = Math.min(50, delta) / 1000
    const ground = this.height - GROUND_PADDING
    for (const buddy of this.buddies) {
      if (buddy === this.dragged) continue
      buddy.wobble += dt * 4
      buddy.timer -= dt
      buddy.wallCooldown -= dt

      buddy.ladderCooldown -= dt
      buddy.cannonCooldown -= dt
      buddy.peerCooldown -= dt
      buddy.treeCooldown -= dt
      buddy.snowmanCooldown -= dt
      buddy.bodyRotation = Math.max(0, buddy.bodyRotation - dt * 14)
      buddy.squash += (1 - buddy.squash) * Math.min(1, dt * 9)

      if (buddy.ladderProgress >= 0) {
        buddy.ladderProgress += dt / 1.45
        const f = Math.min(1, buddy.ladderProgress)
        buddy.x = buddy.ladderStart.x + (buddy.ladderEnd.x - buddy.ladderStart.x) * f
        buddy.y = buddy.ladderStart.y + (buddy.ladderEnd.y - buddy.ladderStart.y) * f
        buddy.bodyY = Math.abs(Math.sin(time * 10)) * 2
        if (f >= 1) {
          buddy.ladderProgress = -1
          buddy.ladder = null
          buddy.action = 'stroll'
          buddy.ladderCooldown = 2
        }
        continue
      }

      const nearbyGift = !buddy.rushingGift ? world.gifts.find((g) => g.resting && Math.abs(g.x - buddy.x) < this.width * 0.35 && Math.abs(g.y - buddy.y) < 120) : null
      if (nearbyGift) {
        buddy.rushingGift = nearbyGift
        buddy.action = 'stroll'
        buddy.dir = nearbyGift.x >= buddy.x ? 1 : -1
      }

      if (buddy.rushingGift) {
        const gift = world.gifts.find((g) => g === buddy.rushingGift)
        if (!gift) {
          buddy.rushingGift = null
        } else {
          buddy.dir = gift.x >= buddy.x ? 1 : -1
          buddy.action = 'stroll'
          buddy.x += buddy.dir * Math.max(92, buddy.speed * 1.9) * dt
          if (Math.hypot(gift.x - buddy.x, gift.y - buddy.y) < 26) {
            buddy.rushingGift = null
            if (this.onGiftReached) this.onGiftReached(gift, buddy)
            effects.burst(buddy.x, buddy.y + 30, { hearts: true })
          }
          continue
        }
      }

      if (buddy.treeCooldown <= 0) {
        const nearTree = (world.trees || []).find((tree) => Math.abs(tree.x - buddy.x) < 30 && Math.abs(tree.y - buddy.y) < 35)
        if (nearTree) {
          buddy.treeCooldown = rnd(9, 15)
          buddy.dir = nearTree.x >= buddy.x ? 1 : -1
          if (buddy.vy <= 1) { buddy.vy = 150; buddy.falling = true }
          if (nearTree.onDock && Math.random() < 0.22) nearTree.falling = true
          nearTree.shake = 0.45
          effects.burst(nearTree.x, nearTree.y - 34 * nearTree.scale, { hearts: true })
        }
      }

      if (buddy.snowmanCooldown <= 0) {
        const nearSnowman = (world.snowmen || []).find((snowman) => Math.abs(snowman.x - buddy.x) < 34 && Math.abs(snowman.y - buddy.y) < 42)
        if (nearSnowman) {
          buddy.snowmanCooldown = rnd(10, 16)
          buddy.dir = nearSnowman.x >= buddy.x ? 1 : -1
          if (buddy.vy <= 1) { buddy.vy = 170; buddy.falling = true }
          nearSnowman.wobble = 0.5
          effects.burst((buddy.x + nearSnowman.x) / 2, buddy.y + 34, { hearts: true })
        }
      }

      if (buddy.peerCooldown <= 0) {
        const other = this.buddies.find((peer) => peer !== buddy && !peer.falling && Math.abs(peer.y - buddy.y) < 25 && Math.abs(peer.x - buddy.x) < 32)
        if (other) {
          buddy.peerCooldown = rnd(10, 16)
          other.peerCooldown = rnd(10, 16)
          buddy.dir = other.x >= buddy.x ? 1 : -1
          other.dir = -buddy.dir
          effects.burst((buddy.x + other.x) / 2, buddy.y + 32, { hearts: true })
          if (Cfg.snowballsEnabled && Math.random() < 0.5) this.tossBall(buddy)
          else {
            if (buddy.vy <= 1) { buddy.vy = 140; buddy.falling = true }
            if (other.vy <= 1) { other.vy = 140; other.falling = true }
          }
        }
      }

      if (Cfg.snowballsEnabled && buddy.cannonCooldown <= 0 && buddy.action === 'stroll' && Math.random() < 0.025) {
        const targets = [
          ...(world.trees || []).filter((tree) => Math.abs(tree.x - buddy.x) > 75 && Math.abs(tree.x - buddy.x) < 560)
            .map((tree) => ({ x: tree.x, y: tree.y - 34 * tree.scale, kind: 'tree', ref: tree })),
          ...(world.balls || []).filter((ball) => Math.abs(ball.x - buddy.x) > 75 && Math.abs(ball.x - buddy.x) < 560)
            .map((ball) => ({ x: ball.x, y: ball.y + 12, kind: 'ball', ref: ball })),
          ...this.buddies.filter((other) => other !== buddy && Math.abs(other.x - buddy.x) > 75 && Math.abs(other.x - buddy.x) < 560)
            .map((other) => ({ x: other.x, y: other.y + 18, kind: 'buddy', ref: other })),
        ]
        if (targets.length) {
          const target = targets[Math.floor(Math.random() * targets.length)]
          buddy.cannonCooldown = rnd(16, 26)
          buddy.action = 'idle'
          buddy.timer = 2.8
          this.fireCannon(buddy, target, effects)
          continue
        }
      }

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
        buddy.vx *= Math.pow(0.985, dt * 60)
        if (buddy.y > this.height - 52 && buddy.vy > 0) {
          buddy.y = this.height - 52
          buddy.vy = -buddy.vy * 0.45
        }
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
        if (buddy.vy < -75 && !buddy.parachute) {
          buddy.parachute = true
          effects.burst(buddy.x, buddy.y + 38, { hearts: false, count: 10 })
        }
        if (buddy.parachute) {
          buddy.vy += (-72 - buddy.vy) * Math.min(1, dt * 6.5)
          buddy.vx += (Cfg.windBias * 44 - buddy.vx * 0.85) * dt
        }
        if (buddy.y > 75 && ((buddy.x <= 18 && buddy.vx < -35) || (buddy.x >= this.width - 18 && buddy.vx > 35))) {
          this.attachWall(buddy, buddy.x < this.width * 0.5 ? -1 : 1)
        }
        continue
      }

      if (buddy.action === 'stroll') {
        const moveSpeed = buddy.rushingGift ? Math.max(92, buddy.speed * 1.9) : buddy.speed
        buddy.x += buddy.dir * moveSpeed * dt
        if (buddy.x < 36) { buddy.x = 36; buddy.dir = 1 }
        if (buddy.x > this.width - 36) { buddy.x = this.width - 36; buddy.dir = -1 }
        if (!buddy.rushingGift && buddy.wallCooldown <= 0 && (buddy.x <= 34 || buddy.x >= this.width - 34) && Math.random() < 0.45) {
          this.attachWall(buddy, buddy.x < this.width * 0.5 ? -1 : 1)
          buddy.wallClimbDir = 1
          continue
        }
        if (!buddy.rushingGift && buddy.ladderCooldown <= 0 && Math.random() < 0.018) {
          const edgeX = buddy.dir < 0 ? 36 : this.width - 36
          buddy.ladderStart = { x: buddy.x, y: ground }
          buddy.ladderEnd = { x: edgeX, y: 84 }
          buddy.ladderProgress = 0
          buddy.ladder = { start: { ...buddy.ladderStart }, end: { ...buddy.ladderEnd } }
          effects.burst(edgeX, 16, { hearts: false, count: 10 })
        }
        if (buddy.timer <= 0) {
          const roll = Math.random()
          if (roll < 0.30 && Cfg.snowballsEnabled) buddy.action = 'throwBall'
          else if (roll < 0.44 && Cfg.snowballsEnabled && buddy.snowmanCooldown <= 0) { buddy.action = 'buildSnowman'; buddy.snowmanCooldown = 34 }
          else buddy.action = 'idle'
          buddy.timer = buddy.action === 'throwBall' ? 0.8 : buddy.action === 'buildSnowman' ? 1.0 : rnd(1.0, 2.2)
        }
      } else if (buddy.action === 'idle') {
        buddy.bodyY = Math.abs(Math.sin(time * 3.2 + buddy.kind)) * 1.0
        if (buddy.timer <= 0) { if (Math.random() < 0.5) buddy.dir = -buddy.dir; buddy.action = 'stroll'; buddy.speed = rnd(36, 58); buddy.timer = rnd(2.5, 5.5) }
      } else if (buddy.action === 'throwBall') {
        buddy.bodyY = 0
        if (buddy.timer > 0.45 && buddy.timer - dt <= 0.45) this.tossBall(buddy)
        if (buddy.timer <= 0) { buddy.action = 'stroll'; buddy.timer = rnd(2.5, 4.5) }
      } else if (buddy.action === 'buildSnowman') {
        buddy.bodyY = Math.abs(Math.sin(time * 12)) * 2.5
        if (buddy.timer > 0.4 && buddy.timer - dt <= 0.4) this.buildTinySnowman(buddy)
        if (buddy.timer <= 0) { buddy.action = 'stroll'; buddy.timer = rnd(3.0, 5.5) }
      } else {
        buddy.bodyY = Math.abs(Math.sin(time * 7.5)) * 3.0
        if (buddy.timer <= 0) buddy.action = 'stroll'
      }
    }
  }

  draw(ctx) {
    for (const buddy of this.buddies) {
      if (buddy.ladder) drawLadder(ctx, buddy.ladder.start, buddy.ladder.end)
      drawBuddy(ctx, buddy)
    }
  }
}

function drawBuddy(ctx, buddy) {
  const bounce = Math.sin(buddy.wobble) * 2 + (buddy.bodyY || 0)
  ctx.save()
  ctx.translate(buddy.x, buddy.y + bounce)
  if (buddy.parachute) drawParachute(ctx, buddy.dir)
  ctx.rotate(buddy.bodyRotation || 0)
  ctx.scale(buddy.dir, buddy.squash || 1)
  ctx.scale(1.24, 1.24)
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

function drawLadder(ctx, start, end) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const len = Math.max(24, Math.hypot(dx, dy))
  const nx = -dy / len
  const ny = dx / len
  const halfW = 7.2
  ctx.strokeStyle = '#9e653a'
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(start.x + nx * halfW, start.y + ny * halfW)
  ctx.lineTo(end.x + nx * halfW, end.y + ny * halfW)
  ctx.moveTo(start.x - nx * halfW, start.y - ny * halfW)
  ctx.lineTo(end.x - nx * halfW, end.y - ny * halfW)
  ctx.stroke()
  ctx.strokeStyle = '#d99b59'
  ctx.lineWidth = 2.2
  const rungs = Math.max(4, Math.floor(len / 13))
  for (let i = 1; i < rungs; i += 1) {
    const f = i / rungs
    const cx = start.x + dx * f
    const cy = start.y + dy * f
    ctx.beginPath()
    ctx.moveTo(cx + nx * (halfW - 0.5), cy + ny * (halfW - 0.5))
    ctx.lineTo(cx - nx * (halfW - 0.5), cy - ny * (halfW - 0.5))
    ctx.stroke()
  }
  ctx.fillStyle = '#d92638'
  for (let k = 1; k <= 4; k += 1) {
    const f = k / 5
    const side = k % 2 === 0 ? 1 : -1
    ctx.beginPath()
    ctx.arc(start.x + dx * f + nx * halfW * side, start.y + dy * f + ny * halfW * side, 1.9, 0, Math.PI * 2)
    ctx.fill()
  }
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

function ellipse(ctx, x, y, rx, ry, color, rotation = 0) {
  ctx.fillStyle = color
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2); ctx.fill()
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
}

function roundedRect(ctx, x, y, w, h, radius, color) {
  const r = Math.min(radius, w / 2, h / 2)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath(); ctx.fill()
}

function pathShape(ctx, points, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1])
  ctx.closePath(); ctx.fill()
}

function drawFace(ctx, eyeL, eyeR, eyeY, noseX, noseY, cheek, dark) {
  circle(ctx, eyeL, eyeY, 1.5, dark)
  circle(ctx, eyeR, eyeY, 1.5, dark)
  circle(ctx, noseX, noseY, 1.7, dark)
  circle(ctx, eyeL - 3.5, eyeY - 4.2, 2.4, cheek)
  circle(ctx, eyeR + 3.5, eyeY - 4.2, 2.4, cheek)
}

function drawPuppy(ctx, m) {
  ctx.save(); ctx.translate(-11, 12)
  ellipse(ctx, -2, 5, 4.5, 6, m.shade, 0.45)
  ctx.restore()
  ellipse(ctx, -6, 3, 4, 2.5, m.shade)
  ellipse(ctx, 6, 3, 4, 2.5, m.fur)
  ellipse(ctx, -1, 10, 11, 8.5, m.fur)
  ellipse(ctx, 10, 9, 4, 2.75, m.fur)

  roundedRect(ctx, -6.5, 14.5, 17, 5, 2.5, m.red)
  ctx.save(); ctx.translate(-4, 13); ctx.rotate(0.22); roundedRect(ctx, -2.25, -4.5, 4.5, 9, 2, m.green); ctx.restore()

  ctx.save(); ctx.translate(3, 24)
  ellipse(ctx, -10.5, 0, 3.75, 5.5, m.warm, -0.24)
  ellipse(ctx, 10.5, 0, 3.75, 5.5, m.warm, 0.24)
  ellipse(ctx, 0, 0, 11, 9.5, m.fur)
  drawFace(ctx, 0.2, 6.8, 1.5, 4.0, -0.6, m.cheek, m.dark)
  ctx.beginPath(); ctx.moveTo(-7, 8); ctx.quadraticCurveTo(-3, 19, -9, 20); ctx.quadraticCurveTo(3, 16, 7, 8); ctx.closePath(); ctx.fillStyle = m.red; ctx.fill()
  roundedRect(ctx, -8.5, 8, 17, 4.5, 2.2, m.fur)
  circle(ctx, -9.5, 20, 3.2, m.fur)
  ctx.restore()
}

function drawPenguin(ctx, m) {
  ellipse(ctx, -4, 2, 4, 2, m.orange)
  ellipse(ctx, 6, 2, 4, 2, m.orange)
  ellipse(ctx, 0, 15, 12, 13, m.navy)
  ellipse(ctx, 2, 13, 8, 9, m.white)
  ellipse(ctx, 10, 13, 3.5, 6.5, m.navy, -0.35)

  roundedRect(ctx, -8.5, 19.5, 19, 4.5, 2.2, m.red)
  roundedRect(ctx, -6.25, 13, 4.5, 8, 1.8, m.gold)

  ctx.save(); ctx.translate(1, 29)
  ellipse(ctx, 0, 0, 10, 9, m.navy)
  ellipse(ctx, 2.5, -1.5, 7.5, 6, m.white)
  drawFace(ctx, 0.5, 6.5, 1.4, 5.0, -2.2, m.cheek, m.dark)
  pathShape(ctx, [[5, -0.8], [11.5, -2.2], [5, -3.8]], m.orange)
  circle(ctx, -9, 1, 4.2, m.red)
  ctx.restore()
}

function drawReindeer(ctx, m) {
  circle(ctx, -11, 13, 4.2, m.cream)
  ellipse(ctx, -6, 3, 3, 3.25, m.dark)
  ellipse(ctx, 6, 3, 3, 3.25, m.dark)
  ellipse(ctx, -1, 11, 11.5, 8.5, m.caramel)
  ellipse(ctx, 1, 9, 6.5, 4.5, m.cream)
  ellipse(ctx, 10, 8, 3.25, 2.75, m.caramel)

  roundedRect(ctx, -5.5, 16, 15, 4, 2, m.green)
  circle(ctx, 7, 15.5, 3, m.gold)

  ctx.save(); ctx.translate(3, 25)
  roundedRect(ctx, -6.4, 6, 2.8, 12, 1.4, m.antler)
  roundedRect(ctx, 3.6, 6, 2.8, 12, 1.4, m.antler)
  roundedRect(ctx, -8.6, 8, 2.2, 6, 1.1, m.antler)
  roundedRect(ctx, 6.4, 8, 2.2, 6, 1.1, m.antler)
  ellipse(ctx, 0, 0, 10, 9, m.caramel)
  ellipse(ctx, 5, -3, 6, 4.5, m.cream)
  drawFace(ctx, 0.5, 6.8, 1.5, 9.5, -1.2, m.cheek, m.dark)
  circle(ctx, 9.5, -1.2, 3.0, m.red)
  ctx.restore()
}

function drawGingerbread(ctx, m) {
  ellipse(ctx, -5, 4, 4, 3.5, m.cookie)
  ellipse(ctx, 5, 4, 4, 3.5, m.cookie)
  ellipse(ctx, 0, 12, 10.5, 9.5, m.cookie)
  circle(ctx, 2, 14, 2.2, m.red)
  circle(ctx, 2, 8.5, 2.2, m.green)
  ellipse(ctx, 2, 19, 5, 2.5, m.green)
  circle(ctx, 2, 19, 2.0, m.red)
  ellipse(ctx, 11, 13, 4, 2.75, m.cookie)
  roundedRect(ctx, 8.5, 10.5, 2.2, 5, 1, m.icing)

  ctx.save(); ctx.translate(1, 27)
  ellipse(ctx, 0, 0, 10, 9, m.cookie)
  ellipse(ctx, 0, 7.5, 7, 2.5, m.icing)
  drawFace(ctx, 0, 6, 1.5, 6.4, 1.5, m.cheek, m.icing)
  circle(ctx, 0.4, 1.5, 0.8, m.dark)
  circle(ctx, 6.4, 1.5, 0.8, m.dark)
  ctx.strokeStyle = m.icing; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -3.2); ctx.quadraticCurveTo(3.2, -6.2, 6.5, -3.2); ctx.stroke()
  ctx.restore()
}

function drawPolarBear(ctx, m) {
  circle(ctx, -11, 12, 4.5, m.shade)
  ellipse(ctx, -6, 3.5, 4.5, 3.25, m.shade)
  ellipse(ctx, 6, 3.5, 4.5, 3.25, m.fur)
  ellipse(ctx, 0, 11, 12, 9.5, m.fur)
  ellipse(ctx, 11, 11, 4, 3, m.fur)

  roundedRect(ctx, -8.5, 16.5, 19, 5, 2.5, m.red)
  ctx.save(); ctx.translate(-4, 14); ctx.rotate(0.18); roundedRect(ctx, -2.25, -4.5, 4.5, 9, 2, m.red); ctx.restore()

  ctx.save(); ctx.translate(2, 26)
  circle(ctx, -8.5, 7.5, 4.2, m.fur); circle(ctx, 8.5, 7.5, 4.2, m.fur)
  circle(ctx, -8.5, 7.5, 2.2, m.shade); circle(ctx, 8.5, 7.5, 2.2, m.shade)
  ellipse(ctx, 0, 0, 11, 9.5, m.fur)
  ellipse(ctx, 3.5, -2.2, 5.5, 4, m.shade)
  drawFace(ctx, 0.2, 6.8, 1.5, 4.2, -0.8, m.cheek, m.dark)
  ctx.beginPath(); ctx.moveTo(-7, 7); ctx.quadraticCurveTo(0, 19, 7, 7); ctx.closePath(); ctx.fillStyle = m.green; ctx.fill()
  roundedRect(ctx, -7.5, 7.2, 15, 3.8, 1.8, m.gold)
  circle(ctx, 0, 15.5, 3.2, m.fur)
  ctx.restore()
}

function drawElf(ctx, m) {
  ellipse(ctx, -4.5, 2.5, 4, 2.25, m.boots)
  ellipse(ctx, 5.5, 2.5, 4.25, 2.25, m.boots)
  pathShape(ctx, [[-10, 5], [-7, 20], [7, 20], [10, 5]], m.green)
  roundedRect(ctx, -8.5, 9.4, 17, 3.2, 1, m.dark)
  roundedRect(ctx, -0.75, 8.9, 4.5, 4.2, 0.8, m.gold)
  ellipse(ctx, 0, 19, 9, 3, m.red)
  ellipse(ctx, 9, 14, 3.75, 2.25, m.green)
  circle(ctx, 12.5, 14, 2.6, m.red)

  ctx.save(); ctx.translate(0.5, 27)
  pathShape(ctx, [[-7, -1], [-13.5, 3], [-7, 3.5]], m.skin)
  pathShape(ctx, [[7, -1], [13.5, 3], [7, 3.5]], m.skin)
  ellipse(ctx, 0, 0, 9, 8.25, m.skin)
  drawFace(ctx, -0.6, 5.0, 1.4, 5.0, 1.2, m.cheek, m.dark)
  ctx.strokeStyle = m.dark; ctx.lineWidth = 1.3; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -2.8); ctx.quadraticCurveTo(2.5, -5.2, 5, -2.8); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-8, 6); ctx.quadraticCurveTo(-2, 18, -10, 19); ctx.quadraticCurveTo(4, 15, 8, 6); ctx.closePath(); ctx.fillStyle = m.green; ctx.fill()
  roundedRect(ctx, -8.5, 6.5, 17, 4, 2, m.red)
  circle(ctx, -10.5, 19, 2.7, m.gold)
  ctx.restore()
}
