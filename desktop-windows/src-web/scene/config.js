// 与原 macOS Sources/ConfigAndStats.swift 的 Cfg 默认值逐项对齐。
export const Cfg = {
  targetFlakes: 340,
  flakeSizeScale: 1.0,
  windBias: 0,
  driftDepth: 24,
  colW: 3,
  gravity: 900,
  get pollInterval() { return this.saveBattery ? 1 / 15 : 1 / 30 },
  maxClumps: 900,
  dockPad: 10,
  dockTopOffset: -1,
  ballStartRadius: 3,
  ballMaxRadius: 28,
  maxBalls: 20,
  dockGain: 3.0,

  snowOnWindows: true,
  snowOnDock: true,
  dockHoverDropSnow: false,
  autoClear: true,
  snowballsEnabled: true,
  dockBuddyEnabled: true,
  buddyCounts: [1, 1, 1, 1, 1, 1],
  plowStyle: 0,
  plowSpeedScale: 1.0,
  plowLivePreview: true,
  cleanupThreshold: 0.8,
  sweepDuration: 7.0,
  sweepInterval: 180,

  garlandsEnabled: true,
  garlandPreset: 0,
  garlandTwinkle: 0.45,

  christmasTreesEnabled: true,
  christmasTreePlacement: 0,
  showOverFullscreen: true,
  saveBattery: false,
  screensaverIdleSeconds: 0,

  reindeerInterval: 600,
  jingle: false,
  santaWithReindeer: true,
  reindeerFlightDuration: 9.0,

  get intensityFraction() { return Math.max(0, Math.min(1, (this.targetFlakes - 40) / 910)) },
  get fallSpeed() { return 1.15 + this.intensityFraction * 1.95 },
  get gustScale() { return 0.75 + this.intensityFraction * 1.10 },
  get effectiveTargetFlakes() { return this.saveBattery ? Math.min(this.targetFlakes, 140) : this.targetFlakes },
  get windowPileMax() { return Math.max(8, this.driftDepth * 0.68) },
  get dockPileMax() { return Math.max(10, this.driftDepth * 0.85) },
  get groundPileMax() { return this.driftDepth },

  flakesInFront: true,
  inFrontFraction: 0.45,

  buddies: [
    { id: 'puppy', label: '小狗', emoji: '🐶', speed: 46, fur: '#8b5a36', shade: '#633c22', red: '#d92638', green: '#2f9e57' },
    { id: 'penguin', label: '企鹅', emoji: '🐧', speed: 38, fur: '#24355c', shade: '#17233f', orange: '#f28c28', white: '#f8fbff', red: '#d92638', gold: '#ffc747' },
    { id: 'reindeer', label: '麋鹿', emoji: '🦌', speed: 48, fur: '#94572e', shade: '#6b3d1e', cream: '#f4e2c6', green: '#2f9e57', gold: '#ffc747' },
    { id: 'gingerbread', label: '姜饼人', emoji: '🧁', speed: 44, fur: '#b86e36', shade: '#8a4b26', red: '#e0313f', green: '#2f9e57', white: '#fff3e6' },
    { id: 'polarBear', label: '北极熊', emoji: '🐻‍❄️', speed: 40, fur: '#eef3f8', shade: '#c7d5e5', red: '#d92638', green: '#2f9e57' },
    { id: 'elf', label: '小精灵', emoji: '🧝', speed: 52, fur: '#2f9e57', shade: '#1e7341', boots: '#5c2f1b', gold: '#ffc747', red: '#d92638', skin: '#ffd7b5' },
  ],

  plowStyles: [
    { body: '#f4b824', cabin: '#4b3b20', trim: '#2f2b22', label: '经典黄' },
    { body: '#d92638', cabin: '#5c1620', trim: '#fff3e6', label: '圣诞红' },
    { body: '#f2c79b', cabin: '#8a4b26', trim: '#e0313f', label: '姜饼糖' },
    { body: '#bfe8ff', cabin: '#3f7d9a', trim: '#ffffff', label: '冰晶雪' },
  ],

  garlandPalettes: [
    ['#ff3d38', '#ffc747', '#3dc766', '#5cb8ff'],
    ['#ffdb8f', '#ffb84d', '#ffedc7'],
    ['#9ee0ff', '#57b2ff', '#effaff'],
    ['#ff4d85', '#52ebb8', '#ffb3d9', '#faf6ff'],
  ],

  reindeerOptions: [1, 5, 10, 30],
  sweepOptions: [1, 3, 5, 10],
  screensaverOptions: [0, 30, 60, 180, 300, 600],

  builtInTracks: [
    { file: 'We Wish You.mp3', title: 'We Wish You a Merry Christmas', subtitle: 'Kevin MacLeod · CC-BY 4.0' },
    { file: 'Jingle Bells.mp3', title: 'Jingle Bells · 铃儿响叮当', subtitle: 'Kevin MacLeod · CC-BY 4.0' },
    { file: 'Deck the Halls B.mp3', title: 'Deck the Halls · 装饰大厅', subtitle: 'Kevin MacLeod · CC-BY 4.0' },
    { file: 'Silent Night.mp3', title: 'Silent Night · 平安夜', subtitle: 'Kevin MacLeod · CC-BY 4.0' },
    { file: 'Dance Of The Sugar Plum Fairies.mp3', title: '糖梅仙子舞曲', subtitle: 'Kevin MacLeod · CC-BY 4.0' },
  ],
}

const PERSIST_KEY = 'snowtale_windows_settings_v1'
const persisted = loadPersisted()
Object.assign(Cfg, persisted.settings || {})
Cfg.buddyCounts = [0, 1, 2, 3, 4, 5].map((n) => Number(Cfg.buddyCounts[n] ?? 1))
if (!Cfg.reindeerOptions.includes(Cfg.reindeerInterval / 60)) Cfg.reindeerInterval = Cfg.reindeerOptions[0] * 60
if (!Cfg.sweepOptions.includes(Cfg.sweepInterval / 60)) Cfg.sweepInterval = Cfg.sweepOptions[0] * 60
if (!Cfg.screensaverOptions.includes(Cfg.screensaverIdleSeconds)) Cfg.screensaverIdleSeconds = 0

export function saveSettings() {
  const { buddies, plowStyles, garlandPalettes, reindeerOptions, sweepOptions, screensaverOptions, builtInTracks, ...settings } = Cfg
  try {
    localStorage.setItem(PERSIST_KEY, JSON.stringify({ settings, savedAt: Date.now() }))
  } catch { /* browser preview */ }
}

function loadPersisted() {
  try {
    const raw = localStorage.getItem(PERSIST_KEY)
    return raw ? JSON.parse(raw) : { settings: {} }
  } catch {
    return { settings: {} }
  }
}

export const Stats = {
  flakesToday: 0,
  snowmenBuilt: 0,
  plowTrips: 0,
  load() {
    try {
      this.flakesToday = Number(localStorage.getItem('wic_flakes_today') || 0)
      this.snowmenBuilt = Number(localStorage.getItem('wic_snowmen_built') || 0)
      this.plowTrips = Number(localStorage.getItem('wic_plow_trips') || 0)
    } catch { /* browser preview */ }
  },
  flush() {
    try {
      localStorage.setItem('wic_flakes_today', String(this.flakesToday))
      localStorage.setItem('wic_snowmen_built', String(this.snowmenBuilt))
      localStorage.setItem('wic_plow_trips', String(this.plowTrips))
    } catch { /* browser preview */ }
  },
  addFlake() { this.flakesToday += 1; this.flush() },
  addSnowman() { this.snowmenBuilt += 1; this.flush() },
  addPlowTrip() { this.plowTrips += 1; this.flush() },
}
Stats.load()
