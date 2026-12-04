import { Cfg, Stats, saveSettings } from './scene/config.js'
import { SnowField } from './snow/flakes.js'
import { BuddyScene } from './scene/buddies.js'
import { GarlandScene, PlowScene, ReindeerScene, TreeScene } from './scene/decorations.js'
import { SnowballScene } from './scene/balls.js'
import { GiftScene } from './scene/gifts.js'
import { ParticleScene } from './scene/particles.js'
import { HolidayPlayer, playJingle, playSantaArrival } from './audio/player.js'

const canvas = document.querySelector('#snow-canvas')
const panel = document.querySelector('#settings-panel')
const showPanel = document.querySelector('#show-panel')

const field = new SnowField(canvas)
const buddies = new BuddyScene(window.innerWidth, window.innerHeight)
const garlands = new GarlandScene(window.innerWidth)
const plows = new PlowScene(window.innerWidth, window.innerHeight)
const reindeer = new ReindeerScene(window.innerWidth)
const trees = new TreeScene(window.innerWidth, window.innerHeight)
const balls = new SnowballScene(window.innerWidth, window.innerHeight)
const gifts = new GiftScene(window.innerWidth, window.innerHeight)
const effects = new ParticleScene(window.innerWidth, window.innerHeight)
const player = new HolidayPlayer()

buddies.onTossBall = (ball) => {
  if (ball.snowmanPart) balls.addStackedPart(ball)
  else balls.spawnCannonBall(ball.x, ball.y, ball.vx, ball.vy, ball.shooter)
}
buddies.onGiftReached = (gift, buddy) => {
  const nearTree = trees.trees.find((tree) => Math.abs(tree.x - buddy.x) < 420 && Math.abs(tree.y - buddy.y) < 80 && tree.gifts.length < 9)
  if (nearTree && Math.random() < 0.8) gifts.flyToTree(gift, nearTree)
  else gifts.unwrap(gift)
  effects.burst(gift.x, gift.y + 10, { hearts: true })
  buddy.action = 'idle'
  buddy.timer = 1.65
}
gifts.onGiftHang = (point) => effects.burst(point.x, point.y, { hearts: true })

const bindings = [
  'snowOnWindows', 'snowOnDock', 'autoClear', 'snowballsEnabled', 'santaWithReindeer',
  'jingle', 'christmasTreesEnabled', 'dockBuddyEnabled', 'garlandsEnabled',
  'showOverFullscreen', 'dockHoverDropSnow', 'saveBattery', 'plowLivePreview',
]

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]

function refreshBindings() {
  $$('[data-bind]').forEach((el) => {
    const key = el.dataset.bind
    const active = Boolean(Cfg[key])
    el.classList.toggle('active', active)
    el.classList.toggle('on', active)
    if (el.matches('.switch')) el.setAttribute('aria-pressed', String(active))
  })
}

function toggleBinding(key) {
  Cfg[key] = !Cfg[key]
  if (key === 'dockBuddyEnabled') buddies.spawn()
  if (key === 'christmasTreesEnabled') trees.sync()
  if (key === 'garlandsEnabled') garlands.rebuild()
  if (key === 'snowballsEnabled') { balls.balls = []; balls.snowmen = [] }
  if (key === 'saveBattery') field.applyBatterySaver()
  saveSettings()
  refreshBindings()
}

function bindSliders() {
  const sliders = [
    ['flake-count', 'targetFlakes', 'flake-count-value', (v) => field.setSetting('count', v)],
    ['flake-size', 'flakeSizeScale', 'flake-size-value', (v) => field.setSetting('size', v)],
    ['wind', 'windBias', 'wind-value', (v) => field.setSetting('wind', v * 100)],
    ['drift', 'driftDepth', 'drift-value', (v) => field.setSetting('drift', v)],
    ['plow-speed', 'plowSpeedScale', 'plow-speed-value', (v) => { Cfg.plowSpeedScale = Number(v) }],
    ['twinkle', 'garlandTwinkle', 'twinkle-value', (v) => { Cfg.garlandTwinkle = Number(v) }],
    ['volume', null, null, (v) => player.setVolume(v)],
  ]
  for (const [id, key, label, apply] of sliders) {
    const input = $(`#${id}`)
    const valueLabel = $(`#${label}`)
    if (!input) continue
    const show = () => { if (valueLabel) valueLabel.textContent = input.value }
    input.addEventListener('input', () => { show(); apply(input.value) })
    show()
  }
}


function renderTrackList() {
  const list = $('#track-list')
  list.innerHTML = ''
  player.tracks.forEach((track, index) => {
    const row = document.createElement('button')
    row.type = 'button'
    row.className = `track-row${index === player.currentIndex ? ' active' : ''}`
    row.textContent = `${index + 1}. ${track.title}`
    row.addEventListener('click', () => player.playTrack(index))
    list.appendChild(row)
  })
  const current = player.currentTrack
  $('#track-title').textContent = current.title
  $('#track-sub').textContent = current.subtitle
  $('#play-track').textContent = player.isPlaying ? '⏸' : '▶'
}

function bindMusic() {
  player.onStateChange = renderTrackList
  $('#prev-track').addEventListener('click', () => player.prevTrack())
  $('#next-track').addEventListener('click', () => player.nextTrack())
  $('#play-track').addEventListener('click', () => player.togglePlay())
  $('#shuffle-track').addEventListener('click', () => { player.isShuffle = !player.isShuffle; renderTrackList() })
  $('#local-music').addEventListener('change', (event) => {
    player.addLocalFiles([...event.target.files])
    event.target.value = ''
    renderTrackList()
  })
  renderTrackList()
}

function optionPills(selector, values, selected, onPick) {
  const root = $(selector)
  root.innerHTML = ''
  values.forEach((value, index) => {
    const pill = document.createElement('button')
    pill.type = 'button'
    pill.className = `option-pill${index === selected ? ' active' : ''}`
    pill.textContent = value
    pill.addEventListener('click', () => onPick(index, pill))
    root.appendChild(pill)
  })
}

function renderOptions() {
  optionPills('#reindeer-intervals', Cfg.reindeerOptions.map((m) => `${m}分`), Cfg.reindeerOptions.indexOf(Cfg.reindeerInterval / 60), (i) => { Cfg.reindeerInterval = Cfg.reindeerOptions[i] * 60; saveSettings(); renderOptions() })
  optionPills('#tree-placement', ['Dock', '底部', '全部'], Cfg.christmasTreePlacement, (i) => { Cfg.christmasTreePlacement = i; trees.sync(); saveSettings(); renderOptions() })
  optionPills('#sweep-intervals', Cfg.sweepOptions.map((m) => `${m}分`), Cfg.sweepOptions.indexOf(Cfg.sweepInterval / 60), (i) => { Cfg.sweepInterval = Cfg.sweepOptions[i] * 60; saveSettings(); renderOptions() })
  optionPills('#plow-styles', Cfg.plowStyles.map((s) => s.label), Cfg.plowStyle, (i) => { Cfg.plowStyle = i; saveSettings(); renderOptions() })
  optionPills('#garland-presets', ['经典', '暖光', '冰晶', '糖果'], Cfg.garlandPreset, (i) => { Cfg.garlandPreset = i; garlands.rebuild(); saveSettings(); renderOptions() })
}

function renderBuddyChips() {
  const root = $('#buddy-chips')
  root.innerHTML = ''
  Cfg.buddies.forEach((meta, index) => {
    const count = Cfg.buddyCounts[index] ?? 1
    const chip = document.createElement('div')
    chip.className = `buddy-chip${count ? ' active' : ''}`
    chip.innerHTML = `<button type="button" data-dir="-1" aria-label="减少">−</button><span class="count">${meta.emoji} ${count}</span><button type="button" data-dir="1" aria-label="增加">+</button>`
    chip.querySelector('[data-dir="-1"]').addEventListener('click', () => adjustBuddy(index, -1))
    chip.querySelector('[data-dir="1"]').addEventListener('click', () => adjustBuddy(index, 1))
    root.appendChild(chip)
  })
  $('#buddy-count').textContent = `🐾 圣诞伙伴团（${Cfg.buddyCounts.reduce((a, b) => a + b, 0)}位）`
}

function adjustBuddy(index, delta) {
  Cfg.buddyCounts[index] = Math.max(0, Math.min(3, (Cfg.buddyCounts[index] ?? 1) + delta))
  buddies.spawn()
  renderBuddyChips()
  saveSettings()
}

function bindActions() {
  $$('[data-action]').forEach((el) => el.addEventListener('click', () => runAction(el.dataset.action)))
  $$('[data-bind]').forEach((el) => el.addEventListener('click', () => toggleBinding(el.dataset.bind)))
}

function runAction(action) {
  switch (action) {
    case 'shake-windows': if (!Cfg.snowOnWindows) return; field.syncCount(); break
    case 'snow-burst': if (!Cfg.snowOnDock) return; for (let i = 0; i < 120; i += 1) field.flakes.push(field.createFlake(false)); break
    case 'sweep-now': plows.start(); break
    case 'build-snowman': balls.spawnAt(window.innerWidth * 0.35, 60); balls.spawnAt(window.innerWidth * 0.5, 40); balls.spawnAt(window.innerWidth * 0.65, 60); break
    case 'summon-santa': reindeer.start(); if (Cfg.jingle) { void playSantaArrival(); void playJingle() } break
    case 'fly-reindeer': reindeer.start(); break
    case 'add-tree': trees.addTree(); break
    case 'clear-trees': trees.clear(); break
    case 'toggle-login': alert('Windows 开机自启：打包后将通过 Tauri 启动项写入当前用户登录目录；当前预览版仅记录开关状态。'); break
    case 'music-credits': alert('曲目：Kevin MacLeod · CC-BY 4.0，内置五首圣诞音乐。'); break
    case 'import-music': $('#local-music').click(); break
    case 'screensaver': alert('圣诞屏保预览：当前覆盖窗口已置顶显示；完整全屏屏保将在后续 Windows 会话层补齐。'); break
    default: break
  }
}

function resize() {
  field.resize()
  field.applyBatterySaver()
  buddies.resize(window.innerWidth, window.innerHeight)
  garlands.resize(window.innerWidth)
  plows.resize(window.innerWidth, window.innerHeight)
  reindeer.resize(window.innerWidth)
  trees.resize(window.innerWidth, window.innerHeight)
  balls.resize(window.innerWidth, window.innerHeight)
  gifts.resize(window.innerWidth, window.innerHeight)
  effects.resize(window.innerWidth, window.innerHeight)
}

window.addEventListener('resize', resize)

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

canvas.addEventListener('pointerdown', (event) => {
  const { x, y } = pointerPosition(event)
  const time = performance.now() / 1000
  if (buddies.pointerDown(x, y)) return
  if (trees.pointerDown(x, y)) return
  if (gifts.pointerDown(x, y)) return
  if (balls.pointerDown(x, y)) return
  balls.spawnAt(x, y)
})

canvas.addEventListener('pointermove', (event) => {
  const { x, y } = pointerPosition(event)
  buddies.pointerMove(x, y)
  trees.pointerMove(x, y)
  balls.pointerMove(x, y)
})

window.addEventListener('pointerup', (event) => {
  const { x, y } = pointerPosition(event)
  const time = performance.now() / 1000
  buddies.pointerUp(x, y, time, effects)
  trees.pointerUp(x, y, time)
  balls.pointerUp()
  syncSceneHitTest(x, y)
})

window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return
  const rect = canvas.getBoundingClientRect()
  syncSceneHitTest(event.clientX - rect.left, event.clientY - rect.top)
})

panel.addEventListener('pointerdown', (event) => event.stopPropagation())
showPanel.addEventListener('pointerdown', (event) => event.stopPropagation())

function updateIdleLabel() {
  const label = Cfg.screensaverIdleSeconds <= 0 ? '⏱ 关' : Cfg.screensaverIdleSeconds < 60 ? `⏱ ${Cfg.screensaverIdleSeconds}秒` : `⏱ ${Cfg.screensaverIdleSeconds / 60}分`
  const idle = $('#idle-cycle')
  idle.textContent = label
  idle.classList.toggle('active', Cfg.screensaverIdleSeconds > 0)
}

$('#idle-cycle').addEventListener('click', () => {
  const idx = Cfg.screensaverOptions.indexOf(Cfg.screensaverIdleSeconds)
  Cfg.screensaverIdleSeconds = Cfg.screensaverOptions[(idx + 1) % Cfg.screensaverOptions.length]
  saveSettings()
  updateIdleLabel()
})

$('#hide-panel').addEventListener('click', () => { panel.classList.add('hidden'); showPanel.classList.remove('hidden'); syncHitTest() })
showPanel.addEventListener('click', () => { panel.classList.remove('hidden'); showPanel.classList.add('hidden'); syncHitTest() })

const hitTest = {
  tauri: false,
  set: null,
  current: false,
}

async function setupHitTest() {
  try {
    const tauri = await import('@tauri-apps/api/tauri')
    hitTest.tauri = true
    hitTest.set = (hits) => tauri.invoke('set_overlay_hit_test', { hits })
    syncHitTest()
  } catch { hitTest.tauri = false }
}

function pointOverPanel(x, y) {
  if (panel.classList.contains('hidden')) return false
  const rect = panel.getBoundingClientRect()
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

function hitSceneObject(x, y) {
  if (buddies.buddies.some((b) => Math.hypot(b.x - x, b.y - y) < 30)) return true
  if (trees.trees.some((tree) => Math.abs(x - tree.x) <= 28 * tree.scale && y >= tree.y - 76 * tree.scale && y <= tree.y + 8)) return true
  if (gifts.gifts.some((g) => Math.hypot(g.x - x, g.y - y) <= 22)) return true
  if (balls.balls.some((ball) => Math.hypot(ball.x - x, ball.y - y) < ball.r + 8)) return true
  return false
}

function syncSceneHitTest(x, y) {
  if (!hitTest.tauri) return
  const panelOpen = !panel.classList.contains('hidden')
  const showOpen = !showPanel.classList.contains('hidden')
  const overPanel = panelOpen && pointOverPanel(x, y)
  const shouldCapture = panelOpen || showOpen || (!overPanel && hitSceneObject(x, y))
  if (shouldCapture === hitTest.current) return
  hitTest.current = shouldCapture
  void hitTest.set?.(shouldCapture)
}

function syncHitTest() {
  syncSceneHitTest(0, -1)
}

try {
  const { listen } = await import('@tauri-apps/api/event')
  await listen('toggle-pause', () => field.togglePause())
} catch { /* browser preview */ }
await setupHitTest()

bindSliders()
bindMusic()
renderOptions()
renderBuddyChips()
bindActions()
refreshBindings()
updateIdleLabel()

function render(delta, time) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  garlands.draw(ctx, time, player.isPlaying)
  trees.draw(ctx, time)
  buddies.update(delta, time, effects, { gifts: gifts.gifts, trees: trees.trees, balls: balls.balls, snowmen: balls.snowmen })
  buddies.draw(ctx)
  balls.update(delta, { trees: trees.trees, buddies: buddies.buddies }, effects, { snowmen: balls.snowmen })
  balls.updateSnowmen(delta)
  balls.draw(ctx)
  const pileRatio = Math.min(1, field.flakes.length / Cfg.targetFlakes)
  plows.maybeSweep(time, Cfg.autoClear && Cfg.snowOnDock ? pileRatio : 0)
  plows.update(delta)
  plows.draw(ctx)
  reindeer.maybeFly(time)
  reindeer.update(delta)
  reindeer.maybeDropGifts(delta / 1000, gifts)
  reindeer.draw(ctx)
  trees.update(delta, time)
  gifts.update(delta, trees, buddies)
  gifts.draw(ctx)
  effects.meteor(delta, Cfg.saveBattery)
  effects.update(delta)
  effects.draw(ctx)
}

function frame(previous = performance.now()) {
  const now = performance.now()
  const delta = Math.min(50, now - previous)
  render(delta, now / 1000)
  field.update(delta)
  field.draw()
  requestAnimationFrame(() => frame(now))
}

frame()
