import { Cfg, Stats, saveSettings } from './scene/config.js'
import { SnowField } from './snow/flakes.js'
import { BuddyScene } from './scene/buddies.js'
import { GarlandScene, PlowScene, ReindeerScene, TreeScene } from './scene/decorations.js'
import { SnowballScene } from './scene/balls.js'
import { GiftScene } from './scene/gifts.js'
import { ParticleScene } from './scene/particles.js'
import { playJingle, playSantaArrival } from './audio/player.js'

const canvas = document.querySelector('#snow-canvas')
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
let paused = false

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

async function openSettingsWindow() {
  try {
    const tauri = await import('./tauri-core.js')
    const opened = await tauri.invoke('toggle_settings_window', { visible: true })
    settingsWindowOpen = Boolean(opened)
    if (settingsWindowOpen) {
      showPanel.classList.add('hidden')
      hitTest.current = false
      void hitTest.set?.(false)
    } else {
      showPanel.classList.remove('hidden')
    }
  } catch {
    showPanel.classList.remove('hidden')
  }
}

function showPanelRect() {
  return showPanel.getBoundingClientRect()
}

function pointOverShowPanel(x, y) {
  const rect = showPanelRect()
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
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
})

const hitTest = { tauri: false, set: null, current: false, settingsOpen: false, settingsVisible: async () => false, settingsRect: async () => null }
let settingsWindowOpen = false

async function setupHitTest() {
  try {
    const tauri = await import('./tauri-core.js')
    hitTest.tauri = true
    hitTest.set = (hits) => tauri.invoke('set_overlay_hit_test', { hits })
    hitTest.settingsVisible = async () => Boolean(await tauri.invoke('settings_window_visible'))
    hitTest.settingsRect = async () => tauri.invoke('settings_window_rect')
  } catch {
    hitTest.tauri = false
  }
}

function hitSceneObject(x, y) {
  if (buddies.buddies.some((b) => {
    const cx = b.attachedWall !== 0 ? (b.attachedWall < 0 ? b.x + 22 : b.x - 22) : b.x
    const cy = b.attachedWall !== 0 ? b.y : b.y + 22
    return Math.hypot(cx - x, cy - y) <= 34
  })) return true
  if (trees.trees.some((tree) => Math.abs(x - tree.x) <= 28 * tree.scale && y >= tree.y - 76 * tree.scale && y <= tree.y + 8)) return true
  if (gifts.gifts.some((g) => Math.hypot(g.x - x, g.y - y) <= 22)) return true
  if (balls.balls.some((ball) => Math.hypot(ball.x - x, ball.y - y) < ball.r + 8)) return true
  return false
}

function pointOverSettingsRect(x, y, rect) {
  if (!rect) return false
  const [rx, ry, rw, rh] = rect
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh
}

async function syncSceneHitTest(x, y) {
  if (!hitTest.tauri) return
  const showOpen = !showPanel.classList.contains('hidden')
  const settingsOpen = await hitTest.settingsVisible()
  const rect = settingsOpen ? await hitTest.settingsRect() : null
  const overShowPanel = showOpen && pointOverShowPanel(x, y)
  const overSettings = settingsOpen && pointOverSettingsRect(x, y, rect)
  const shouldCapture = overShowPanel || hitSceneObject(x, y)
  hitTest.settingsOpen = settingsOpen
  if (shouldCapture === hitTest.current) return
  hitTest.current = shouldCapture
  void hitTest.set?.(shouldCapture)
}

showPanel.addEventListener('pointerenter', () => {
  hitTest.current = true
  void hitTest.set?.(true)
})
showPanel.addEventListener('pointerleave', () => {
  hitTest.current = false
  void hitTest.set?.(false)
})

function syncHitTest(x = 0, y = -1) {
  syncSceneHitTest(x, y)
}

window.addEventListener('pointermove', (event) => {
  syncHitTest(event.clientX, event.clientY)
})

window.addEventListener('pointerdown', (event) => {
  syncHitTest(event.clientX, event.clientY)
})

async function handleSceneAction(action) {
  switch (action) {
    case 'shake-windows': if (!Cfg.snowOnWindows) return; field.syncCount(); break
    case 'snow-burst': if (!Cfg.snowOnDock) return; for (let i = 0; i < 120; i += 1) field.flakes.push(field.createFlake(false)); break
    case 'sweep-now': plows.start(); break
    case 'start-screensaver': {
      try {
        const tauri = await import('./tauri-core.js')
        await tauri.invoke('start_screensaver')
      } catch { /* browser preview */ }
      break
    }
    case 'build-snowman': balls.spawnAt(window.innerWidth * 0.35, 60); balls.spawnAt(window.innerWidth * 0.5, 40); balls.spawnAt(window.innerWidth * 0.65, 60); break
    case 'summon-santa': reindeer.start(); if (Cfg.jingle) { void playSantaArrival(); void playJingle() } break
    case 'fly-reindeer': reindeer.start(); break
    case 'add-tree': trees.addTree(); break
    case 'clear-trees': trees.clear(); break
    default: break
  }
}

try {
  const { listen } = await import('./tauri-event.js')
  await listen('toggle-pause', () => { paused = field.togglePause() })
  await listen('settings-action', (event) => handleSceneAction(event.payload?.action))
  await listen('settings-window-closed', () => {
    settingsWindowOpen = false
    showPanel.classList.remove('hidden')
    hitTest.current = false
    void hitTest.set?.(false)
  })
  await listen('settings-config', (event) => {
    const patch = event.payload?.config
    if (patch && typeof patch === 'object') {
      for (const [key, value] of Object.entries(patch)) {
        const descriptor = Object.getOwnPropertyDescriptor(Cfg, key)
        if (!descriptor || descriptor.writable || descriptor.set) Cfg[key] = value
      }
    }
    field.applyBatterySaver()
    if (event.payload?.restartBuddies) buddies.spawn()
    if (event.payload?.rebuildTrees) trees.sync()
    if (event.payload?.rebuildGarlands) garlands.rebuild()
  })
} catch { /* browser preview */ }

await setupHitTest()
showPanel.addEventListener('click', openSettingsWindow)
syncHitTest()

function render(delta, time) {
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  garlands.draw(ctx, time, false)
  trees.draw(ctx, time)
  if (!paused) {
    buddies.update(delta, time, effects, { gifts: gifts.gifts, trees: trees.trees, balls: balls.balls, snowmen: balls.snowmen })
    balls.update(delta, { trees: trees.trees, buddies: buddies.buddies }, effects, { snowmen: balls.snowmen })
    balls.updateSnowmen(delta)
    const pileRatio = Math.min(1, field.flakes.length / Cfg.targetFlakes)
    plows.maybeSweep(time, Cfg.autoClear && Cfg.snowOnDock ? pileRatio : 0)
    plows.update(delta)
    reindeer.maybeFly(time)
    reindeer.update(delta)
    reindeer.maybeDropGifts(delta / 1000, gifts)
    trees.update(delta, time)
    gifts.update(delta, trees, buddies)
    effects.meteor(delta, Cfg.saveBattery)
    effects.update(delta)
  }
  buddies.draw(ctx)
  balls.draw(ctx)
  plows.draw(ctx)
  reindeer.draw(ctx)
  gifts.draw(ctx)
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
