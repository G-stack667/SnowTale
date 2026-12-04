import { Cfg } from './config.js'

const rnd = (a, b) => a + Math.random() * (b - a)
const GROUND_PADDING = 56
const quadratic = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c
const giftSizes = [[18, 16], [21, 15], [16, 19], [20, 18]]
const giftStyles = [
  { box: '#db242e', lid: '#f0383d', ribbon: '#facd3d', dot: '#ffffff' },
  { box: '#1c8047', lid: '#299e57', ribbon: '#e62e38', dot: '#facd66' },
  { box: '#f5c247', lid: '#ffd761', ribbon: '#d61f2e', dot: '#ffffff' },
  { box: '#f5f2eb', lid: '#e62938', ribbon: '#248f52', dot: '#e62938' },
]

export class GiftScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.gifts = []
    this.prizes = []
    this.flying = []
  }

  resize(width, height) { this.width = width; this.height = height }

  dropBatch(x, y, dir = 1, waveId = 0) {
    if (this.gifts.length >= 72) return
    const batch = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < batch; i += 1) {
      this.gifts.push({
        x: x - dir * rnd(32, 58) + rnd(-12, 12),
        y: y - rnd(4, 14),
        vx: dir * rnd(-55, 75) + rnd(-45, 45),
        vy: rnd(20, 95),
        rot: rnd(-0.3, 0.3),
        rotVel: rnd(-3.4, 3.4),
        style: Math.floor(Math.random() * 4),
        waveId,
        resting: false,
        bounced: false,
        restAge: 0,
        life: 36,
      })
    }
  }

  pointerDown(x, y) {
    const hit = [...this.gifts].reverse().find((g) => Math.hypot(g.x - x, g.y - y) <= 22)
    if (!hit) return false
    this.unwrap(hit)
    return true
  }

  flyToTree(gift, tree) {
    this.gifts = this.gifts.filter((g) => g !== gift)
    this.flying.push({
      start: { x: gift.x, y: gift.y },
      end: { x: tree.x, y: tree.y - 28 * tree.scale },
      age: 0,
      life: 0.38,
      style: gift.style,
      tree,
    })
  }

  unwrap(gift) {
    this.gifts = this.gifts.filter((g) => g !== gift)
    if (this.onUnwrap) this.onUnwrap(gift)
    this.prizes.push({
      x: gift.x,
      y: gift.y + 10,
      vy: 72,
      age: 0,
      life: 1.55,
      kind: Math.floor(Math.random() * 4),
      wiggle: Math.random() * Math.PI * 2,
    })
  }

  update(delta, treeScene, buddyScene) {
    const dt = Math.min(50, delta) / 1000
    for (const fly of this.flying) {
      fly.age += dt
      if (fly.age >= fly.life) {
        if (treeScene.acceptGift(fly.style)) {
          if (this.onGiftHang) this.onGiftHang(fly.end)
        }
      }
    }
    this.flying = this.flying.filter((fly) => fly.age < fly.life)
    const ground = this.height - GROUND_PADDING
    for (const g of this.gifts) {
      if (g.resting && buddyScene) {
        const buddy = buddyScene.buddies.find((b) => Math.abs(b.x - g.x) < 360 && Math.abs(b.y - g.y) < 44)
        if (buddy && !buddy.rushingGift && Math.random() < 0.02) buddy.rushingGift = g
      }
      if (!g.resting) {
        g.vy -= Cfg.gravity * 0.34 * dt
        g.vx += Cfg.windBias * 28 * dt
        g.x += g.vx * dt
        g.y += g.vy * dt
        g.rot += g.rotVel * dt
        if (g.y >= ground) {
          g.y = ground
          if (treeScene && treeScene.acceptGift(g.style)) continue
          if (!g.bounced && Math.abs(g.vy) > 95) {
            g.bounced = true
            g.vy = Math.abs(g.vy) * 0.28
            g.vx *= 0.45
            g.rotVel *= 0.25
          } else {
            g.resting = true
            g.vx = 0; g.vy = 0; g.rotVel = 0
            g.rot = 0
          }
        }
      } else {
        g.restAge += dt
      }
    }
    this.gifts = this.gifts.filter((g) => g.restAge < g.life && g.x > -60 && g.x < this.width + 60 && g.y > -45)

    for (const p of this.prizes) {
      p.age += dt
      p.y -= p.vy * dt
      p.vy *= 0.94
      p.wiggle += dt * 9
    }
    this.prizes = this.prizes.filter((p) => p.age < p.life)
  }

  draw(ctx) {
    for (const fly of this.flying) {
      const f = fly.age / fly.life
      const cx = (fly.start.x + fly.end.x) / 2
      const cy = Math.min(fly.start.y, fly.end.y) - 52
      const x = quadratic(fly.start.x, cx, fly.end.x, f)
      const y = quadratic(fly.start.y, cy, fly.end.y, f)
      drawGift(ctx, x, y, f * Math.PI, fly.style, 1 - f * 0.45)
    }
    for (const g of this.gifts) drawGift(ctx, g.x, g.y, g.rot, g.style, 1)
    for (const p of this.prizes) {
      const t = p.age / p.life
      const scale = Math.min(1.15, 0.2 + p.age * 1.5)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(Math.sin(p.wiggle) * 0.16)
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.scale(scale, scale)
      drawPrize(ctx, p.kind)
      ctx.restore()
    }
  }
}

export function drawGift(ctx, x, y, rot, styleIndex, scale = 1) {
  const style = giftStyles[styleIndex % giftStyles.length]
  const [w, h] = giftSizes[styleIndex % giftSizes.length]
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  ctx.fillStyle = style.box
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 2.5); ctx.fill()
  ctx.fillStyle = style.lid
  ctx.beginPath(); ctx.roundRect(-(w + 2.4) / 2, h / 2 - 4.5, w + 2.4, 4.5, 1.5); ctx.fill()
  ctx.fillStyle = style.dot
  ctx.globalAlpha = 0.75
  for (const dx of [-w * 0.26, w * 0.26]) { ctx.beginPath(); ctx.arc(dx, -h * 0.14, 1.4, 0, Math.PI * 2); ctx.fill() }
  ctx.globalAlpha = 1
  ctx.fillStyle = style.ribbon
  ctx.fillRect(-1.8, -h / 2 - 1.2, 3.6, h + 2.4)
  ctx.fillRect(-(w + 1.8) / 2, -1.6, w + 1.8, 3.2)
  ctx.save()
  ctx.translate(-3.5, h / 2 + 2.6); ctx.rotate(0.35); ctx.beginPath(); ctx.ellipse(0, 0, 3.25, 2.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  ctx.save()
  ctx.translate(3.5, h / 2 + 2.6); ctx.rotate(-0.35); ctx.beginPath(); ctx.ellipse(0, 0, 3.25, 2.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  ctx.beginPath(); ctx.arc(0, h / 2 + 1.8, 2.0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

function drawPrize(ctx, kind) {
  ctx.fillStyle = 'rgba(255,224,107,0.34)'
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill()
  if (kind === 0) drawBearPrize(ctx)
  else if (kind === 1) drawCanePrize(ctx)
  else if (kind === 2) drawStarPrize(ctx)
  else drawBellPrize(ctx)
}

function drawBearPrize(ctx) {
  ctx.fillStyle = '#9e653a'
  ctx.beginPath(); ctx.arc(0, 1, 5.8, 0, Math.PI * 2); ctx.arc(-4.6, 6.2, 2.3, 0, Math.PI * 2); ctx.arc(4.6, 6.2, 2.3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#f0d1ac'; ctx.beginPath(); ctx.ellipse(0, -0.4, 2.7, 2.1, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#20242e'; ctx.beginPath(); ctx.arc(-2, 2.4, 1, 0, Math.PI * 2); ctx.arc(2, 2.4, 1, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#e0313f'; ctx.beginPath(); ctx.ellipse(0, -5.2, 3.5, 1.6, 0, 0, Math.PI * 2); ctx.fill()
}

function drawCanePrize(ctx) {
  ctx.strokeStyle = '#fff3e6'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-1, -7); ctx.lineTo(-1, 4); ctx.arc(2.2, 4, 3.2, Math.PI, 0, true); ctx.stroke()
  ctx.strokeStyle = '#e0313f'; ctx.lineWidth = 3.4
  for (const yy of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(-3, yy); ctx.lineTo(1, yy - 0.4); ctx.stroke() }
}

function drawStarPrize(ctx) {
  ctx.fillStyle = '#ffcc3d'
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const r = i % 2 === 0 ? 8.2 : 3.6
    i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath(); ctx.fill()
}

function drawBellPrize(ctx) {
  ctx.fillStyle = '#ffcc3d'
  ctx.beginPath(); ctx.moveTo(-6, -4); ctx.quadraticCurveTo(-5, 5, 0, 6); ctx.quadraticCurveTo(5, 5, 6, -4); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#e0313f'; ctx.beginPath(); ctx.arc(0, -5.2, 2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 6.2, 3.5, 1.5, 0, 0, Math.PI * 2); ctx.fill()
}
