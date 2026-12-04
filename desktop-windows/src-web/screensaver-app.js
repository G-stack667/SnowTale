const canvas = document.querySelector('#sa-canvas')
const ctx = canvas.getContext('2d')
const dateEl = document.querySelector('#sa-date')
const timeEl = document.querySelector('#sa-time')
const pillEl = document.querySelector('#sa-pill')
const musicEl = document.querySelector('#sa-music')

let flakes = []
let motes = []
let bokehs = []
let sleigh = null
let sleighTrail = []
let lastT = performance.now()
let startedAt = lastT
let startX = 0
let exitArmed = false

const rnd = (a, b) => a + Math.random() * (b - a)

function resize() {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  seedScene()
}

function seedScene() {
  bokehs = [
    [0.64, 0.82, 46, 0.26], [0.68, 0.72, 62, 0.28], [0.61, 0.66, 54, 0.24],
    [0.73, 0.62, 66, 0.28], [0.66, 0.54, 58, 0.26], [0.76, 0.50, 72, 0.24],
    [0.58, 0.52, 52, 0.22], [0.93, 0.42, 68, 0.24], [0.96, 0.34, 54, 0.22],
  ].map(([x, y, size, alpha], index) => ({
    x: x * canvas.width, y: y * canvas.height, size, baseAlpha: alpha,
    speed: 1.3 + (index % 4) * 0.4, phase: index * 1.1, warm: index % 3 === 0,
  }))
  motes = Array.from({ length: 24 }, () => ({
    x: rnd(canvas.width * 0.05, canvas.width * 0.95), y: rnd(canvas.height * 0.08, canvas.height * 0.88),
    vy: rnd(6, 15), phase: rnd(0, 6.28), warm: Math.random() < 0.5, alpha: rnd(0.16, 0.4),
  }))
  flakes = Array.from({ length: 64 }, (_, index) => {
    const layer = index % 3
    return {
      x: rnd(0, canvas.width), y: rnd(0, canvas.height),
      size: layer === 0 ? rnd(2.5, 4.5) : layer === 1 ? rnd(5, 8) : rnd(10, 16),
      vy: rnd(16, 44), drift: rnd(8, 20), phase: rnd(0, 6.28), rot: 0,
      alpha: layer === 0 ? rnd(0.18, 0.36) : layer === 1 ? rnd(0.28, 0.52) : rnd(0.10, 0.2),
      crystal: false,
    }
  })
  for (let i = 0; i < 14; i += 1) {
    flakes.push({ x: rnd(0, canvas.width), y: rnd(0, canvas.height), size: rnd(11, 18), vy: rnd(20, 34), drift: rnd(10, 22), phase: rnd(0, 6.28), rot: rnd(-0.8, 0.8), alpha: rnd(0.24, 0.46), crystal: true })
  }
}

function santaSleigh(x, y, scale, dir) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale * dir, scale)
  ctx.strokeStyle = 'rgba(255, 235, 163, 0.85)'
  ctx.fillStyle = 'rgba(46, 33, 20, 0.68)'
  ctx.lineWidth = 1.8
  ctx.beginPath(); ctx.moveTo(-50, -5); ctx.lineTo(-6, -5); ctx.quadraticCurveTo(4, -5, 4, 2); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(-46, -1); ctx.quadraticCurveTo(-48, 10, -40, 15); ctx.lineTo(-22, 10); ctx.quadraticCurveTo(-10, 6, -4, 13); ctx.lineTo(-8, -1); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.arc(-17, 18, 5.5, 0, Math.PI * 2); ctx.fill()
  for (let i = 0; i < 4; i += 1) {
    const dx = 22 + i * 26, dy = 4 + (i % 2) * 4
    ctx.beginPath(); ctx.ellipse(dx, dy, 8, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dx + 5, dy + 2); ctx.lineTo(dx + 10, dy + 9); ctx.lineTo(dx + 14, dy + 8); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dx + 9, dy + 9); ctx.lineTo(dx + 7, dy + 15); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dx - 6, dy - 3); ctx.lineTo(dx - 11, dy - 9); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(dx + 5, dy - 3); ctx.lineTo(dx + 11, dy - 8); ctx.stroke()
    if (i === 3) { ctx.fillStyle = '#ff3d3d'; ctx.beginPath(); ctx.arc(dx + 15, dy + 8, 2.5, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.restore()
}

function spawnSleigh() {
  const dir = Math.random() < 0.5 ? 1 : -1
  sleigh = { dir, x: dir > 0 ? -150 : canvas.width + 150, y: rnd(canvas.height * 0.58, canvas.height * 0.68), age: 0, life: 11 }
}

function update(dt, t) {
  for (const b of bokehs) {
    b.alpha = b.baseAlpha * (0.55 + 0.52 * Math.sin(t * b.speed + b.phase))
  }
  for (const m of motes) {
    m.y += m.vy * dt
    m.x += Math.sin(t * 0.75 + m.phase) * 18 * dt
    if (m.y > canvas.height * 0.92) { m.y = canvas.height * 0.08; m.x = rnd(canvas.width * 0.05, canvas.width * 0.95) }
  }
  for (const f of flakes) {
    f.y -= f.vy * dt
    f.x += (Math.sin(t * 0.75 + f.phase) * f.drift + 6) * dt
    if (f.rot !== 0) f.rot += f.rot * dt
    if (f.y < -22) { f.y = canvas.height + 22; f.x = rnd(0, canvas.width) }
    if (f.x > canvas.width + 22) f.x = -22
  }
  if (!sleigh) {
    if (!sleigh || sleigh.age >= sleigh.life) {
      if (!sleigh) spawnSleigh()
      else sleigh = null
    }
  }
  if (sleigh) {
    sleigh.age += dt
    const p = sleigh.age / sleigh.life
    const endX = sleigh.dir > 0 ? canvas.width + 150 : -150
    sleigh.x += (endX - sleigh.x) / sleigh.life * dt
    sleigh.y += Math.sin(p * Math.PI) * 44 * dt + Math.sin(p * Math.PI * 4) * 5 * dt
    sleighTrail.push({ x: sleigh.x, y: sleigh.y + rnd(-6, 8), age: 0, life: 1.1, size: rnd(4, 8) })
  }
  sleighTrail.forEach((s) => { s.age += dt; s.y -= rnd(6, 22) * dt; s.x += rnd(-18, 18) * dt })
  sleighTrail = sleighTrail.filter((s) => s.age < s.life)
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const b of bokehs) {
    const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.size)
    const color = b.warm ? '255,230,143' : '255,199,92'
    grad.addColorStop(0, `rgba(${color},${b.alpha})`)
    grad.addColorStop(1, `rgba(${color},0)`)
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2); ctx.fill()
  }
  for (const m of motes) {
    const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 12)
    const color = m.warm ? '255,230,148' : '255,194,97'
    grad.addColorStop(0, `rgba(${color},${m.alpha})`)
    grad.addColorStop(1, `rgba(${color},0)`)
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.arc(m.x, m.y, 12, 0, Math.PI * 2); ctx.fill()
  }
  for (const f of flakes) {
    ctx.globalAlpha = f.alpha
    if (f.crystal) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot)
      ctx.strokeStyle = 'rgba(255,250,235,0.92)'; ctx.lineWidth = 1.8
      for (let arm = 0; arm < 6; arm += 1) {
        const a = arm * Math.PI / 3
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * f.size, Math.sin(a) * f.size); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(0, f.size * 0.62); ctx.lineTo(-5.5, f.size * 0.9); ctx.moveTo(0, f.size * 0.62); ctx.lineTo(5.5, f.size * 0.9); ctx.stroke()
      }
      ctx.restore()
    } else {
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size)
      grad.addColorStop(0, 'rgba(255,255,255,0.9)'); grad.addColorStop(0.36, 'rgba(255,255,255,0.44)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  for (const s of sleighTrail) {
    ctx.globalAlpha = Math.max(0, 1 - s.age / s.life) * 0.8
    ctx.fillStyle = '#ffe07a'
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (1 - s.age / s.life), 0, Math.PI * 2); ctx.fill()
  }
  ctx.globalAlpha = 1
  if (sleigh) santaSleigh(sleigh.x, sleigh.y, 0.7, sleigh.dir)
}

function updateClock() {
  const now = new Date()
  timeEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  dateEl.textContent = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
  const month = now.getMonth() + 1, day = now.getDate()
  if (month === 12 && day === 24) pillEl.textContent = '🎄 平安夜快乐 · Silent Night'
  else if (month === 12 && day === 25) pillEl.textContent = '🎄 圣诞快乐 · Merry Christmas'
  else {
    const year = month === 12 && day > 25 ? now.getFullYear() + 1 : now.getFullYear()
    const target = new Date(year, 11, 25)
    const days = Math.max(0, Math.ceil((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000))
    pillEl.textContent = days > 0 ? `🎄 距离圣诞节还有 ${days} 天  ·  Merry Christmas` : '🎄 温馨圣诞木屋 · SnowTale'
  }
  try {
    const raw = localStorage.getItem('snowtale_windows_settings_v1')
    const settings = raw ? JSON.parse(raw).settings : {}
    musicEl.textContent = settings.musicTitle ? `♫  ${settings.musicTitle}` : ''
  } catch { musicEl.textContent = '' }
}

async function closeScreensaver() {
  if (!exitArmed || performance.now() - startedAt < 650) return
  try {
    const tauri = await import('@tauri-apps/api/core')
    await tauri.invoke('close_screensaver')
  } catch { window.close() }
}

window.addEventListener('pointermove', closeScreensaver)
window.addEventListener('pointerdown', closeScreensaver)
window.addEventListener('keydown', closeScreensaver)

function frame(now = performance.now()) {
  const dt = Math.min(50, now - lastT) / 1000
  lastT = now
  update(dt, now / 1000)
  draw()
  requestAnimationFrame(frame)
}

resize()
updateClock()
setInterval(updateClock, 1000)
requestAnimationFrame(() => { exitArmed = true; frame() })
