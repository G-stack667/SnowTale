import { Cfg, Stats, saveSettings } from './scene/config.js'
import { HolidayPlayer, playJingle, playSantaArrival } from './audio/player.js'

const $ = (selector) => document.querySelector(selector)
const $$ = (selector) => [...document.querySelectorAll(selector)]

const player = new HolidayPlayer()
let loginEnabled = false
let paused = false

async function invoke(command, payload = {}) {
  try {
    const tauri = await import('@tauri-apps/api/core')
    return await tauri.invoke(command, payload)
  } catch {
    return null
  }
}

async function broadcastConfig(extra = {}) {
  const { buddies, plowStyles, garlandPalettes, reindeerOptions, sweepOptions, screensaverOptions, builtInTracks, ...config } = Cfg
  const payload = { config: { ...config, ...extra }, restartBuddies: false, rebuildTrees: false, rebuildGarlands: false }
  try {
    const { emit } = await import('@tauri-apps/api/event')
    await emit('settings-config', payload)
  } catch {
    /* browser preview */
  }
  saveSettings()
}

async function broadcastAction(action) {
  try {
    const { emit } = await import('@tauri-apps/api/event')
    await emit('settings-action', { action })
  } catch {
    /* browser preview */
  }
}

function optionPills(selector, values, selected, onPick) {
  const root = $(selector)
  if (!root) return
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
  optionPills('#reindeer-intervals', Cfg.reindeerOptions.map((m) => `${m}分`), Cfg.reindeerOptions.indexOf(Cfg.reindeerInterval / 60), (i) => {
    Cfg.reindeerInterval = Cfg.reindeerOptions[i] * 60
    saveSettings(); renderOptions(); void broadcastConfig()
  })
  optionPills('#tree-placement', ['Dock', '底部', '全部'], Cfg.christmasTreePlacement, (i) => {
    Cfg.christmasTreePlacement = i
    saveSettings(); renderOptions(); void broadcastConfig({ rebuildTrees: true })
  })
  optionPills('#sweep-intervals', Cfg.sweepOptions.map((m) => `${m}分`), Cfg.sweepOptions.indexOf(Cfg.sweepInterval / 60), (i) => {
    Cfg.sweepInterval = Cfg.sweepOptions[i] * 60
    saveSettings(); renderOptions()
  })
  optionPills('#plow-styles', Cfg.plowStyles.map((s) => s.label), Cfg.plowStyle, (i) => {
    Cfg.plowStyle = i
    saveSettings(); renderOptions()
  })
  optionPills('#garland-presets', ['经典', '暖光', '冰晶', '糖果'], Cfg.garlandPreset, (i) => {
    Cfg.garlandPreset = i
    saveSettings(); renderOptions(); void broadcastConfig({ rebuildGarlands: true })
  })
}

function renderBuddyChips() {
  const root = $('#buddy-chips')
  if (!root) return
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
  const count = Cfg.buddyCounts.reduce((a, b) => a + b, 0)
  const buddyCount = $('#buddy-count')
  if (buddyCount) buddyCount.textContent = `🐾 圣诞伙伴团（${count}位）`
}

function adjustBuddy(index, delta) {
  Cfg.buddyCounts[index] = Math.max(0, Math.min(3, (Cfg.buddyCounts[index] ?? 1) + delta))
  renderBuddyChips()
  void broadcastConfig({ restartBuddies: true })
}

function refreshBindings() {
  $$('[data-bind]').forEach((el) => {
    const key = el.dataset.bind
    const active = key === 'loginAtStartup' ? loginEnabled : Boolean(Cfg[key])
    el.classList.toggle('active', active)
    el.classList.toggle('on', active)
    if (el.matches('.switch')) el.setAttribute('aria-pressed', String(active))
  })
}

function toggleBinding(key) {
  Cfg[key] = !Cfg[key]
  const extra = { restartBuddies: key === 'dockBuddyEnabled', rebuildTrees: key === 'christmasTreesEnabled', rebuildGarlands: key === 'garlandsEnabled' }
  saveSettings()
  refreshBindings()
  void broadcastConfig(extra)
}

function updateIdleLabel() {
  const idle = $('#idle-cycle')
  if (!idle) return
  const label = Cfg.screensaverIdleSeconds <= 0 ? '⏱ 关' : Cfg.screensaverIdleSeconds < 60 ? `⏱ ${Cfg.screensaverIdleSeconds}秒` : `⏱ ${Cfg.screensaverIdleSeconds / 60}分`
  idle.textContent = label
  idle.classList.toggle('active', Cfg.screensaverIdleSeconds > 0)
}

function refreshStats() {
  const flakes = $('#stat-flakes')
  const snowmen = $('#stat-snowmen')
  const trips = $('#stat-plows')
  if (flakes) flakes.textContent = Stats.flakesToday.toLocaleString()
  if (snowmen) snowmen.textContent = Stats.snowmenBuilt.toLocaleString()
  if (trips) trips.textContent = Stats.plowTrips.toLocaleString()
}

function updatePauseState() {
  const pauseButton = $('#pause-panel')
  const statusLabel = $('#status-label')
  if (pauseButton) {
    pauseButton.textContent = paused ? '▶ 继续' : '⏸ 暂停'
    pauseButton.classList.toggle('mint', paused)
    pauseButton.classList.toggle('red', !paused)
  }
  if (statusLabel) statusLabel.textContent = paused ? '已暂停' : '正在飘雪'
}

function renderTrackList() {
  const list = $('#track-list')
  if (!list) return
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
  Cfg.musicTitle = current.title
  saveSettings()
}

async function runAction(action) {
  switch (action) {
    case 'toggle-login': {
      loginEnabled = await invoke('set_login', { on: !loginEnabled }) ?? false
      refreshBindings()
      break
    }
    case 'toggle-pause': {
      paused = await invoke('toggle_pause') ?? false
      updatePauseState()
      break
    }
    case 'quit-app': {
      await invoke('quit_app')
      break
    }
    case 'music-credits': alert('曲目：Kevin MacLeod · CC-BY 4.0，内置五首圣诞音乐。'); break
    case 'import-music': $('#local-music').click(); break
    case 'screensaver': await invoke('start_screensaver'); break
    case 'summon-santa':
      if (Cfg.jingle) { void playSantaArrival(); void playJingle() }
      void broadcastAction(action)
      break
    default: void broadcastAction(action); break
  }
}

function bindSliders() {
  const sliders = [
    ['flake-count', 'targetFlakes', 'flake-count-value', (v) => Cfg.targetFlakes = Number(v)],
    ['flake-size', 'flakeSizeScale', 'flake-size-value', (v) => Cfg.flakeSizeScale = Number(v)],
    ['wind', 'windBias', 'wind-value', (v) => Cfg.windBias = Number(v)],
    ['drift', 'driftDepth', 'drift-value', (v) => Cfg.driftDepth = Number(v)],
    ['plow-speed', 'plowSpeedScale', 'plow-speed-value', (v) => Cfg.plowSpeedScale = Number(v)],
    ['twinkle', 'garlandTwinkle', 'twinkle-value', (v) => Cfg.garlandTwinkle = Number(v)],
    ['volume', null, null, (v) => player.setVolume(v)],
  ]
  for (const [id, key, label, apply] of sliders) {
    const input = $(`#${id}`)
    const valueLabel = $(`#${label}`)
    if (!input) continue
    const show = () => { if (valueLabel) valueLabel.textContent = input.value }
    input.addEventListener('input', () => {
      show()
      apply(input.value)
      if (key) saveSettings()
      void broadcastConfig()
    })
    show()
  }
}

function bindActions() {
  $$('[data-action]').forEach((el) => el.addEventListener('click', () => runAction(el.dataset.action)))
  $$('[data-bind]').forEach((el) => el.addEventListener('click', () => toggleBinding(el.dataset.bind)))
  $('#hide-panel').addEventListener('click', async () => {
    await invoke('toggle_settings_window', { visible: false })
  })
  window.addEventListener('beforeunload', () => {
    void invoke('toggle_settings_window', { visible: false })
  })
  $('#prev-track').addEventListener('click', () => player.prevTrack())
  $('#next-track').addEventListener('click', () => player.nextTrack())
  $('#play-track').addEventListener('click', () => player.togglePlay())
  $('#shuffle-track').addEventListener('click', () => { player.isShuffle = !player.isShuffle; renderTrackList() })
  $('#local-music').addEventListener('change', (event) => {
    player.addLocalFiles([...event.target.files])
    event.target.value = ''
    renderTrackList()
  })
  $('#idle-cycle').addEventListener('click', () => {
    const idx = Cfg.screensaverOptions.indexOf(Cfg.screensaverIdleSeconds)
    Cfg.screensaverIdleSeconds = Cfg.screensaverOptions[(idx + 1) % Cfg.screensaverOptions.length]
    saveSettings(); updateIdleLabel(); void broadcastConfig()
  })
}

bindSliders()
bindActions()
void invoke('login_enabled').then((enabled) => { loginEnabled = Boolean(enabled); refreshBindings() })
void invoke('pause_state').then((state) => { paused = Boolean(state); updatePauseState() })
renderOptions()
refreshStats()
updatePauseState()
setInterval(refreshStats, 500)
renderBuddyChips()
refreshBindings()
updateIdleLabel()
renderTrackList()
