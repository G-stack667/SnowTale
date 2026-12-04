import { Cfg, Stats } from './config.js'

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
    const count = Math.max(8, Math.floor(this.width / 58))
    const palette = Cfg.garlandPalettes[Cfg.garlandPreset]
    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1)
      this.bulbs.push({
        x: 18 + u * (this.width - 36),
        y: 18 + Math.sin(u * Math.PI) * 14,
        color: palette[i % palette.length],
        phase: i * 0.85,
      })
    }
  }

  draw(ctx, time, musicPlaying = false) {
    this.musicBoost = musicPlaying ? 1.45 : 1.0
    if (!this.bulbs.length) return
    ctx.strokeStyle = 'rgba(23,61,35,0.92)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    this.bulbs.forEach((bulb, index) => index ? ctx.lineTo(bulb.x, bulb.y) : ctx.moveTo(bulb.x, bulb.y))
    ctx.stroke()
    const freq = (1.2 + Cfg.garlandTwinkle * 7.8) * this.musicBoost
    for (const bulb of this.bulbs) {
      const pulse = 0.5 + 0.5 * Math.sin(time * freq + bulb.phase)
      ctx.globalAlpha = 0.35 + pulse * 0.65
      ctx.fillStyle = bulb.color
      ctx.beginPath(); ctx.arc(bulb.x, bulb.y + 5, 3.2 + pulse * 1.4, 0, Math.PI * 2); ctx.fill()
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
    ctx.save(); ctx.translate(this.x, y); ctx.scale(this.direction, 1)
    ctx.fillStyle = style.body
    ctx.beginPath(); ctx.roundRect(-44, -22, 72, 20, 6); ctx.fill()
    ctx.fillStyle = style.cabin
    ctx.beginPath(); ctx.roundRect(18, -34, 28, 24, 5); ctx.fill()
    ctx.fillStyle = style.trim
    ctx.beginPath(); ctx.moveTo(-44, -22); ctx.lineTo(-62, -4); ctx.lineTo(-44, -4); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#20242e'
    for (const wheelX of [-28, 14]) { ctx.beginPath(); ctx.arc(wheelX, -3, 9, 0, Math.PI * 2); ctx.fill() }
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

  draw(ctx) {
    if (!this.active) return
    ctx.save(); ctx.translate(this.x, this.y)
    ctx.strokeStyle = '#94572e'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(20, 0); ctx.stroke()
    ctx.fillStyle = '#94572e'
    ctx.beginPath(); ctx.ellipse(0, -6, 20, 10, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3dc766'; ctx.fillRect(-8, -14, 16, 4)
    if (Cfg.santaWithReindeer) {
      ctx.fillStyle = '#d92638'
      ctx.beginPath(); ctx.arc(2, -22, 8, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#fff3e6'; ctx.fillRect(-4, -18, 12, 4)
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
      trees.push({ x: this.width * 0.12, y: this.height - 22, scale: 0.84, baseScale: 0.84, onDock: true, anchorFrac: 0.03, phase: 0, gifts: [], tapTime: -99, shake: 0 })
      trees.push({ x: this.width * 0.88, y: this.height - 22, scale: 0.84, baseScale: 0.84, onDock: true, anchorFrac: 0.97, phase: 1.7, gifts: [], tapTime: -99, shake: 0 })
    }
    if (groundMode) {
      trees.push({ x: Math.min(92, this.width * 0.12), y: this.height - 18, scale: 1.12, baseScale: 1.12, onDock: false, anchorFrac: 0.12, phase: 0.8, gifts: [], tapTime: -99, shake: 0 })
      trees.push({ x: this.width - Math.min(92, this.width * 0.12), y: this.height - 18, scale: 1.12, baseScale: 1.12, onDock: false, anchorFrac: 0.88, phase: 2.5, gifts: [], tapTime: -99, shake: 0 })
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
  ctx.save(); ctx.translate(tree.x, tree.y); ctx.rotate(wobble); ctx.scale(s, s)
  ctx.fillStyle = '#7a4a24'; ctx.fillRect(-5, -18, 10, 18)
  ctx.fillStyle = '#1e7341'
  for (let i = 0; i < 3; i += 1) {
    const y = -18 - i * 18
    const w = 34 - i * 7
    ctx.beginPath(); ctx.moveTo(0, y - 24); ctx.lineTo(-w / 2, y); ctx.lineTo(w / 2, y); ctx.closePath(); ctx.fill()
  }
  const palette = ['#ff3d38', '#ffc747', '#57b2ff', '#fff3e6']
  for (let i = 0; i < 8; i += 1) {
    const u = i / 7
    const y = -12 - u * 46
    const x = Math.sin(u * Math.PI * 2 + tree.phase) * 10
    ctx.globalAlpha = 0.7 + Math.sin(time * 2 + i) * 0.3
    ctx.fillStyle = palette[i % palette.length]
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill()
  }
  for (const gift of tree.gifts || []) drawGiftOnTree(ctx, gift)
  ctx.globalAlpha = 1
  ctx.restore()
  if (tree.magicRing > 0) {
    const t = 1 - tree.magicRing / 0.85
    ctx.save(); ctx.globalAlpha = 1 - t; ctx.strokeStyle = 'rgba(92,239,200,0.88)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(tree.x, tree.y - 46 * s, 16 + t * 72, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
  }
}

function drawGiftOnTree(ctx, gift) {
  const styles = [['#d92638', '#ffc747'], ['#2f9e57', '#fff3e6'], ['#4269d8', '#ffc747'], ['#e07ab2', '#fff3e6']]
  const [box, ribbon] = styles[gift.style % styles.length]
  ctx.fillStyle = box; ctx.fillRect(gift.x - 5, gift.y - 4, 10, 8)
  ctx.fillStyle = ribbon; ctx.fillRect(gift.x - 1, gift.y - 4, 2, 8); ctx.fillRect(gift.x - 5, gift.y - 1, 10, 2)
}
