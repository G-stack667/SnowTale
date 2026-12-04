import { Cfg, Stats } from './config.js'
import { drawGift } from './gifts.js'

export class GarlandScene {
  constructor(width) {
    this.width = width
    this.bulbs = []
    this.musicBoost = 1
    this.rebuild()
  }

  resize(width) { this.width = width; this.rebuild() }

  rebuild() {
    this.bulbs = []
    if (!Cfg.garlandsEnabled || this.width < 120) return
    const inset = 14
    const span = Math.max(40, this.width - inset * 2)
    const swags = Math.max(2, Math.round(span / 148))
    const stepW = span / swags
    const palette = Cfg.garlandPalettes[Cfg.garlandPreset]
    let idx = 0
    for (let i = 0; i < swags; i += 1) {
      const x0 = inset + i * stepW
      for (let k = 0; k < 4; k += 1) {
        const u = (k + 0.5) / 4
        this.bulbs.push({
          x: x0 + u * stepW,
          y: -1 - 4 * u * (1 - u) * 18,
          color: palette[idx % palette.length],
          phase: idx * 0.85,
        })
        idx += 1
      }
    }
  }

  draw(ctx, time, musicPlaying = false) {
    this.musicBoost = musicPlaying ? 1.45 : 1.0
    if (!this.bulbs.length) return
    ctx.strokeStyle = 'rgba(23,61,35,0.92)'
    ctx.lineWidth = 1.45
    ctx.lineCap = 'round'
    ctx.beginPath()
    const swagCount = Math.max(2, Math.round((this.width - 28) / 148))
    const inset = 14
    const span = Math.max(40, this.width - inset * 2)
    for (let i = 0; i < swagCount; i += 1) {
      const x0 = inset + i * span / swagCount
      const x1 = x0 + span / swagCount
      const midX = (x0 + x1) / 2
      const midY = -1 - 18 * 2
      i === 0 ? ctx.moveTo(inset, -1) : ctx.lineTo(x0, -1)
      ctx.quadraticCurveTo(midX, midY, x1, -1)
    }
    ctx.stroke()
    const freq = (1.2 + Cfg.garlandTwinkle * 7.8) * this.musicBoost
    const amp = 0.22 + Cfg.garlandTwinkle * 0.65
    for (const bulb of this.bulbs) {
      const pulse = 0.5 + 0.5 * Math.sin(time * freq + bulb.phase)
      const glow = Math.max(0.18, Math.min(1, (1 - amp) + amp * pulse))
      ctx.globalAlpha = glow
      ctx.fillStyle = bulb.color
      ctx.beginPath(); ctx.arc(bulb.x, bulb.y - 5.2, 11 * (0.85 + 0.28 * pulse), 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#c7a857'
      ctx.globalAlpha = 0.95
      ctx.fillRect(bulb.x - 1.4, bulb.y - 2.7, 2.8, 2.4)
      ctx.globalAlpha = Math.min(1, 0.55 + 0.45 * glow)
      ctx.fillStyle = bulb.color
      ctx.beginPath(); ctx.ellipse(bulb.x, bulb.y - 5.5, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.globalAlpha = 0.88
      ctx.beginPath(); ctx.arc(bulb.x - 0.8, bulb.y - 4.2, 0.95, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

export class PlowScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.active = false
    this.x = -120
    this.direction = 1
    this.lastTrip = -999
  }

  resize(width, height) { this.width = width; this.height = height }

  maybeSweep(time, pileRatio = 0) {
    if (this.active) return
    const thresholdReached = Cfg.autoClear && pileRatio >= Cfg.cleanupThreshold
    const intervalReached = Cfg.autoClear && time - this.lastTrip > Cfg.sweepInterval
    if (thresholdReached || intervalReached) this.start()
  }

  start() {
    this.active = true
    this.direction = Math.random() > 0.5 ? 1 : -1
    this.x = this.direction > 0 ? -120 : this.width + 120
  }

  update(delta) {
    if (!this.active) return
    const speed = this.width / Cfg.sweepDuration / 1000 * Cfg.plowSpeedScale * (Cfg.plowLivePreview ? 1 : 0.72)
    this.x += this.direction * speed * delta
    const finished = this.direction > 0 ? this.x > this.width + 120 : this.x < -120
    if (finished) {
      this.active = false
      this.lastTrip = performance.now() / 1000
      Stats.addPlowTrip()
    }
  }

  draw(ctx) {
    if (!this.active) return
    const style = Cfg.plowStyles[Cfg.plowStyle]
    const y = this.height - 28
    ctx.save(); ctx.translate(this.x, y); ctx.scale(this.direction, -1)
    if (Cfg.plowStyle === 1) {
      ctx.fillStyle = style.bedAccent; ctx.beginPath(); ctx.roundRect(-29, 17, 11, 10, 1.5); ctx.fill()
      ctx.fillStyle = style.trim; ctx.fillRect(-25.75, 17, 2.5, 10)
      ctx.fillStyle = style.trim; ctx.beginPath(); ctx.roundRect(-17, 18, 12, 12, 1.5); ctx.fill()
      ctx.fillStyle = style.body; ctx.fillRect(-12.25, 18, 2.5, 12)
    } else {
      ctx.fillStyle = '#fafafa'
      ctx.beginPath(); ctx.moveTo(-32, 24); ctx.quadraticCurveTo(-18, 31, -4, 24); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = style.body
    ctx.beginPath(); ctx.roundRect(-34, 8, 32, 16, 3.5); ctx.fill()
    if (Cfg.plowStyle === 2) {
      ctx.fillStyle = style.bedAccent
      for (const sx of [-27, -19, -11]) { ctx.save(); ctx.translate(sx, 13); ctx.rotate(-0.38); ctx.beginPath(); ctx.roundRect(-1.75, -4.5, 3.5, 9, 1); ctx.fill(); ctx.restore() }
      ctx.fillStyle = style.trim; ctx.beginPath(); ctx.roundRect(-34, 21.5, 32, 3, 1.5); ctx.fill()
    } else if (Cfg.plowStyle === 1) {
      ctx.fillStyle = style.trim; ctx.beginPath(); ctx.roundRect(-34, 14.5, 32, 3, 1.2); ctx.fill()
      ctx.strokeStyle = style.bedAccent; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(-18, 16, 4.5, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = style.body; ctx.beginPath(); ctx.arc(-18, 20, 1.3, 0, Math.PI * 2); ctx.fill()
    } else if (Cfg.plowStyle === 3) {
      ctx.fillStyle = style.trim; ctx.beginPath(); ctx.roundRect(-34, 14.5, 32, 3.5, 1.5); ctx.fill()
      ctx.fillStyle = '#ffffff'; for (const sx of [-25, -18, -11]) { ctx.beginPath(); ctx.arc(sx, 16, 1.6, 0, Math.PI * 2); ctx.fill() }
    } else {
      ctx.fillStyle = style.bedAccent
      for (const sx of [-27, -19, -11]) { ctx.save(); ctx.translate(sx, 13); ctx.rotate(-0.38); ctx.beginPath(); ctx.roundRect(-1.75, -4.5, 3.5, 9, 1); ctx.fill(); ctx.restore() }
    }
    ctx.fillStyle = style.body
    ctx.beginPath(); ctx.roundRect(-1, 8, 24, 22, 4.5); ctx.fill()
    ctx.fillStyle = style.trim; ctx.beginPath(); ctx.roundRect(-1, 27.2, 23, 3.5, 1.7); ctx.fill()
    ctx.fillStyle = style.glass; ctx.beginPath(); ctx.roundRect(9, 17, 12, 10, 2); ctx.fill()
    ctx.fillStyle = style.beacon
    ctx.globalAlpha = 0.38; ctx.beginPath(); ctx.arc(12, 33.5, 6.5, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.roundRect(9.25, 30.4, 5.5, 4.2, 1.5); ctx.fill()
    if (Cfg.plowStyle === 3) {
      ctx.strokeStyle = style.trim; ctx.lineWidth = 3.2; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(-35, 2); ctx.lineTo(24, 2); ctx.quadraticCurveTo(30, 2, 31, 8); ctx.stroke()
      ctx.fillStyle = style.trim; for (const sx of [-20, 14]) { ctx.beginPath(); ctx.roundRect(sx - 1.5, 2, 3, 6, 1); ctx.fill() }
    } else {
      ctx.fillStyle = '#292e38'; ctx.beginPath(); ctx.roundRect(-34, 4.5, 60, 5, 2); ctx.fill()
      for (const wheelX of [-20, 14]) {
        ctx.fillStyle = '#1f2126'; ctx.beginPath(); ctx.arc(wheelX, 5.5, 5.5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#9ea8b8'; ctx.beginPath(); ctx.arc(wheelX, 5.5, 2.3, 0, Math.PI * 2); ctx.fill()
      }
    }
    ctx.fillStyle = style.bladeEdge
    ctx.beginPath(); ctx.roundRect(21, 4.25, 14, 3.5, 1.5); ctx.fill()
    ctx.fillStyle = style.blade
    ctx.beginPath(); ctx.moveTo(32, 18); ctx.quadraticCurveTo(34, 7, 39, 0.5); ctx.lineTo(35, 0.5); ctx.quadraticCurveTo(31, 7, 29, 17); ctx.closePath(); ctx.fill()
    ctx.restore()
  }
}

export class ReindeerScene {
  constructor(width) {
    this.width = width
    this.active = false
    this.x = -160
    this.y = 90
    this.lastFlight = -999
    this.dropAcc = 0
  }

  resize(width) { this.width = width }

  maybeFly(time) {
    if (this.active) return
    if (time - this.lastFlight > Cfg.reindeerInterval) this.start()
  }

  start() { this.active = true; this.x = -160; this.y = 70 + Math.random() * 70; this.dropped = false; this.dropAcc = 0 }

  update(delta) {
    if (!this.active) return
    this.x += this.width / Cfg.reindeerFlightDuration / 1000 * delta
    if (this.x > this.width + 160) { this.active = false; this.lastFlight = performance.now() / 1000 }
  }

  maybeDropGifts(dt, giftScene) {
    if (!this.active || this.x < 10 || this.x > this.width - 10) return
    this.dropAcc += dt
    const interval = Cfg.santaWithReindeer ? 0.28 : 0.55
    if (this.dropAcc >= interval) {
      this.dropAcc = 0
      giftScene.dropBatch(this.x, this.y, 1, 0)
    }
  }

  drawDeer(ctx, x, y, scale, color, lead, phase) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale)
    ctx.fillStyle = '#e6c28f'
    ctx.beginPath(); ctx.moveTo(-31, 5); ctx.lineTo(-47, 13); ctx.lineTo(-42, -2); ctx.closePath(); ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath(); ctx.ellipse(-2, 0, 33.5, 17, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#c28f59'
    ctx.beginPath(); ctx.ellipse(1, -6, 21.5, 7, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.translate(25, 4); ctx.rotate(-0.35)
    ctx.fillStyle = '#e01f24'; ctx.beginPath(); ctx.roundRect(-5.5, -11, 11, 22, 4); ctx.fill(); ctx.restore()
    ctx.fillStyle = '#f5bd38'; ctx.beginPath(); ctx.arc(31, -5, 3.4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(35, 11, 13.5, 15.5, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#e6c28f'; ctx.beginPath(); ctx.ellipse(50, 5, 12.5, 7, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(28, 24, 4.5, 7, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3d1f0f'; ctx.beginPath(); ctx.arc(42, 15, 2.1, 0, Math.PI * 2); ctx.fill()
    for (const baseX of [29, 41]) {
      ctx.save(); ctx.translate(baseX, 23); ctx.rotate(0.12)
      ctx.fillStyle = '#3d1f0f'; ctx.beginPath(); ctx.roundRect(-1.5, 0, 3, 24, 1.5); ctx.fill()
      ctx.restore()
    }
    if (lead) {
      ctx.globalAlpha = 0.28; ctx.fillStyle = '#e01f24'; ctx.beginPath(); ctx.arc(63, 6, 8, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(63, 6, 4.4, 0, Math.PI * 2); ctx.fill()
    } else {
      ctx.fillStyle = '#572e17'; ctx.beginPath(); ctx.arc(62, 6, 2.8, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = color
    for (const legX of [-24, -9, 9, 24]) { ctx.beginPath(); ctx.roundRect(legX - 2.5, -21, 5, 26, 2); ctx.fill() }
    ctx.restore()
  }

  draw(ctx) {
    if (!this.active) return
    const specs = Cfg.santaWithReindeer
      ? [[12, -2, 0.82, '#572e17', false, 0.10], [34, 9, 0.78, '#68381c', false, 0.04], [84, 4, 0.76, '#572e17', false, 0.12], [128, 15, 0.74, '#7a4521', true, 0]]
      : [[15, 0, 0.82, '#572e17', false, 0.08], [78, 13, 0.72, '#7a4521', true, 0]]
    const bounce = Math.sin(this.x * 0.04) * 4
    ctx.save(); ctx.translate(this.x, this.y + bounce); ctx.scale(1, -1)
    ctx.strokeStyle = '#f5bd38'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
    for (const [px, py, scale] of specs) {
      ctx.beginPath(); ctx.moveTo(-46, 12); ctx.quadraticCurveTo((px - 46) / 2, py - 6, px + 28 * scale, py + 8 * scale); ctx.stroke()
    }
    for (const spec of specs) this.drawDeer(ctx, ...spec)
    if (Cfg.santaWithReindeer) {
      ctx.fillStyle = '#8f5c2e'
      ctx.beginPath(); ctx.ellipse(-102, 18, 17, 17, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#1f7a40'; ctx.beginPath(); ctx.roundRect(-115.5, 24, 15, 14, 2); ctx.fill()
      ctx.fillStyle = '#f5bd38'; ctx.fillRect(-108, 24, 4, 14)
      ctx.fillStyle = '#e6c28f'; ctx.beginPath(); ctx.roundRect(-101, 21, 14, 16, 2); ctx.fill()
      ctx.fillStyle = '#e01f24'; ctx.fillRect(-94, 21, 4, 16)
    }
    ctx.fillStyle = '#e01f24'
    ctx.beginPath(); ctx.moveTo(-130, 12); ctx.quadraticCurveTo(-88, 4, -44, 10); ctx.quadraticCurveTo(-36, -8, -34, -19); ctx.lineTo(-116, -19); ctx.quadraticCurveTo(-129, -4, -130, 12); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#f5bd38'; ctx.beginPath(); ctx.roundRect(-129, 6.25, 86, 5.5, 2.8); ctx.fill()
    ctx.save(); ctx.translate(-124, 22); ctx.rotate(-0.14)
    ctx.fillStyle = '#a81419'; ctx.beginPath(); ctx.roundRect(-5.5, -28, 11, 56, 5.5); ctx.fill(); ctx.restore()
    ctx.strokeStyle = '#f5bd38'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(-132, -31); ctx.bezierCurveTo(-112, -38, -64, -38, -42, -31); ctx.quadraticCurveTo(-22, -32, -24, -14); ctx.stroke()
    if (Cfg.santaWithReindeer) {
      ctx.save(); ctx.translate(-66, 20)
      ctx.fillStyle = '#e01f24'; ctx.beginPath(); ctx.ellipse(-1, -2, 16, 15, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(1.25, -14, 5.5, 24, 2.5); ctx.fill()
      ctx.beginPath(); ctx.ellipse(0, 10, 12, 4, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.roundRect(-15, -8.75, 28, 5.5, 2); ctx.fill()
      ctx.fillStyle = '#f5bd38'; ctx.beginPath(); ctx.roundRect(0.25, -9.25, 7.5, 6.5, 1.2); ctx.fill()
      ctx.fillStyle = '#fdd1b8'; ctx.beginPath(); ctx.arc(1, 16, 10.5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(1, 22, 8, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#e01f24'; ctx.beginPath(); ctx.moveTo(-8, 22); ctx.lineTo(8, 22); ctx.lineTo(1, 34); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
}

export class TreeScene {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.trees = []
    this.dragged = null
    this.dragOffset = { x: 0, y: 0 }
    this.tapCombo = new Map()
    this.sync()
  }

  resize(width, height) { this.width = width; this.height = height; this.sync() }

  sync() {
    if (!Cfg.christmasTreesEnabled) { this.trees = []; return }
    const dockMode = Cfg.christmasTreePlacement === 0 || Cfg.christmasTreePlacement === 2
    const groundMode = Cfg.christmasTreePlacement === 1 || Cfg.christmasTreePlacement === 2
    const trees = []
    if (dockMode) {
      trees.push({ x: Math.max(20, this.width * 0.03), y: this.height - 22, scale: 0.84, baseScale: 0.84, onDock: true, anchorFrac: 0.03, phase: 0, gifts: [], tapTime: -99, shake: 0 })
      trees.push({ x: Math.min(this.width - 20, this.width * 0.97), y: this.height - 22, scale: 0.84, baseScale: 0.84, onDock: true, anchorFrac: 0.97, phase: 1.7, gifts: [], tapTime: -99, shake: 0 })
    }
    if (groundMode) {
      trees.push({ x: Math.min(92, this.width * 0.12), y: 2, scale: 1.12, baseScale: 1.12, onDock: false, anchorFrac: 0.12, phase: 0.8, gifts: [], tapTime: -99, shake: 0 })
      trees.push({ x: this.width - Math.min(92, this.width * 0.12), y: 2, scale: 1.12, baseScale: 1.12, onDock: false, anchorFrac: 0.88, phase: 2.5, gifts: [], tapTime: -99, shake: 0 })
    }
    this.trees = trees
  }

  addTree() {
    const wantDock = Cfg.christmasTreePlacement === 0 || (Cfg.christmasTreePlacement === 2 && Math.random() < 0.5)
    const x = wantDock
      ? this.width * (0.14 + Math.random() * 0.72)
      : Math.random() < 0.5 ? Math.min(140, this.width * 0.12) : Math.max(this.width - 140, this.width * 0.88)
    const scale = wantDock ? 0.72 : 0.92
    this.trees.push({ x, y: this.height - 18, scale, baseScale: scale, onDock: wantDock, anchorFrac: x / this.width, phase: Math.random() * Math.PI * 2, gifts: [], tapTime: -99, shake: 0 })
  }

  clear() { this.trees = [] }

  pointerDown(x, y) {
    const hit = [...this.trees].reverse().find((tree) => Math.abs(x - tree.x) <= 28 * tree.scale && y >= tree.y - 76 * tree.scale && y <= tree.y + 8)
    if (!hit) return false
    this.dragged = hit
    this.dragOffset = { x: hit.x - x, y: hit.y - y }
    return true
  }

  pointerMove(x, y) {
    if (!this.dragged) return
    this.dragged.x = Math.max(36, Math.min(this.width - 36, x + this.dragOffset.x))
    this.dragged.y = Math.max(80, Math.min(this.height - 18, y + this.dragOffset.y))
  }

  pointerUp(x, y, time) {
    const tree = this.dragged
    this.dragged = null
    if (!tree) return false
    if (Math.hypot(x - tree.x, y - tree.y) < 8 || x == null) this.triggerTap(tree, time)
    return true
  }

  triggerTap(tree, time) {
    tree.shake = 0.45
    const combo = time - tree.tapTime < 2.4 ? (this.tapCombo.get(tree) || 1) + 1 : 1
    this.tapCombo.set(tree, combo)
    tree.tapTime = time
    if (combo >= 3) {
      this.tapCombo.set(tree, 0)
      tree.magicRing = 0.85
    }
  }

  acceptGift(style) {
    const targets = this.trees.filter((tree) => tree.gifts.length < 9)
    if (!targets.length) return false
    const tree = targets[Math.floor(Math.random() * targets.length)]
    const slots = [[-14,20],[13,23],[0,28],[-11,36],[11,40],[-6,48],[7,52],[-3,58],[4,63]]
    const slot = slots[tree.gifts.length % slots.length]
    tree.gifts.push({ x: slot[0], y: slot[1], style })
    tree.scale = Math.min(tree.baseScale * 2.26, tree.baseScale * (1 + tree.gifts.length * 0.14))
    this.triggerTap(tree, performance.now() / 1000)
    if (tree.gifts.length >= 9) {
      tree.gifts = []
      tree.scale = tree.baseScale
    }
    return true
  }

  update(delta, time) {
    const dt = Math.min(50, delta) / 1000
    for (const tree of this.trees) {
      tree.shake = Math.max(0, tree.shake - dt)
      tree.magicRing = Math.max(0, (tree.magicRing || 0) - dt)
      const targetY = tree.onDock ? this.height - 22 : this.height - 18
      tree.y += (targetY - tree.y) * (1 - Math.pow(0.0004, dt))
      if (tree.gifts.length) {
        const targetScale = Math.min(tree.baseScale * 2.26, tree.baseScale * (1 + tree.gifts.length * 0.14))
        tree.scale += (targetScale - tree.scale) * (1 - Math.pow(0.003, dt))
      } else {
        tree.scale += (tree.baseScale - tree.scale) * (1 - Math.pow(0.003, dt))
      }
    }
  }

  draw(ctx, time) {
    for (const tree of this.trees) drawTree(ctx, tree, time)
  }
}

function drawTree(ctx, tree, time) {
  const s = tree.scale
  const wobble = tree.shake > 0 ? Math.sin(tree.shake * 42) * 0.11 * (tree.shake / 0.45) : 0
  ctx.save(); ctx.translate(tree.x, tree.y); ctx.rotate(wobble); ctx.scale(s, -s)

  ctx.fillStyle = '#704021'
  ctx.beginPath(); ctx.roundRect(-5.5, 7, 11, 14, 2); ctx.fill()

  ctx.fillStyle = '#db333d'
  ctx.beginPath(); ctx.roundRect(-20.5, 5, 11, 9.5, 1.5); ctx.fill()
  ctx.fillStyle = '#facd47'
  ctx.fillRect(-15.9, 5, 2.2, 9.5)
  ctx.fillStyle = '#248047'
  ctx.beginPath(); ctx.roundRect(9, 4.5, 10, 8.6, 1.5); ctx.fill()
  ctx.fillStyle = '#facd47'
  ctx.fillRect(13.9, 4.5, 2.2, 8.6)

  const tiers = [
    { bottom: 11, top: 38, halfW: 28, color: '#145c33' },
    { bottom: 28, top: 56, halfW: 22, color: '#1a7040' },
    { bottom: 46, top: 72, halfW: 15, color: '#21854a' },
  ]
  for (const tier of tiers) {
    ctx.beginPath()
    ctx.moveTo(0, tier.top)
    ctx.quadraticCurveTo(tier.halfW * 0.52, (tier.bottom + tier.top) / 2 - 2, tier.halfW, tier.bottom)
    ctx.quadraticCurveTo(tier.halfW * 0.45, tier.bottom - 2, 0, tier.bottom + 3.5)
    ctx.quadraticCurveTo(-tier.halfW * 0.45, tier.bottom - 2, -tier.halfW, tier.bottom)
    ctx.quadraticCurveTo(-tier.halfW * 0.52, (tier.bottom + tier.top) / 2 - 2, 0, tier.top)
    ctx.closePath()
    ctx.fillStyle = tier.color
    ctx.fill()
    ctx.strokeStyle = 'rgba(13,56,31,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = 'rgba(245,245,245,0.78)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-tier.halfW * 0.82, tier.bottom + 2.2)
    ctx.quadraticCurveTo(-tier.halfW * 0.45, tier.bottom + 1.5, -tier.halfW * 0.18, tier.bottom + 6.0)
    ctx.moveTo(tier.halfW * 0.20, tier.bottom + 5.8)
    ctx.quadraticCurveTo(tier.halfW * 0.50, tier.bottom + 1.2, tier.halfW * 0.80, tier.bottom + 2.0)
    ctx.stroke()
  }

  const pulse = 1.14 - 0.2 * Math.abs(Math.sin(time * 1.1 + tree.phase))
  ctx.save(); ctx.translate(0, 76); ctx.scale(pulse, pulse)
  ctx.fillStyle = '#ffd638'; ctx.strokeStyle = '#fff3a6'; ctx.lineWidth = 0.8
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const a = i * Math.PI / 5 - Math.PI / 2
    const r = i % 2 === 0 ? 7.2 : 3.2
    const px = Math.cos(a) * r; const py = -Math.sin(a) * r
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)
  }
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.restore()

  const bulbs = [
    [-12, 20, '#ff3d38'], [6, 23, '#ffd63d'], [16, 17, '#ff9e33'],
    [-8, 37, '#ffd63d'], [9, 41, '#ff3d38'], [0, 56, '#ffebaa'],
  ]
  bulbs.forEach(([bx, by, color], index) => {
    const pulse = 0.25 + 0.7 * Math.abs(Math.sin(time * 1.8 + tree.phase + index * 0.22))
    ctx.globalAlpha = 0.72 * pulse
    ctx.fillStyle = color
    ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = color
    ctx.beginPath(); ctx.arc(bx, by, 2.3, 0, Math.PI * 2); ctx.fill()
  })
  ctx.globalAlpha = 1
  for (const gift of tree.gifts || []) drawGiftOnTree(ctx, gift)
  ctx.restore()
  if (tree.magicRing > 0) {
    const t = 1 - tree.magicRing / 0.85
    ctx.save(); ctx.globalAlpha = 1 - t; ctx.strokeStyle = 'rgba(92,239,200,0.88)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(tree.x, tree.y - 46 * s, 16 + t * 72, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  }
}

function drawGiftOnTree(ctx, gift) {
  drawGift(ctx, gift.x, gift.y, 0, gift.style, 0.55, false)
}
