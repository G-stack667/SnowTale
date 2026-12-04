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
    { id: 'puppy', label: '小狗', emoji: '🐶', speed: 46, fur: '#fafafa', shade: '#e3eaf7', warm: '#edcfad', red: '#e02938', green: '#299e57', gold: '#facd42', dark: '#1f1f1f', cheek: '#ff9eb3', white: '#fdfdff' },
    { id: 'penguin', label: '企鹅', emoji: '🐧', speed: 38, navy: '#24365c', white: '#fdfdff', orange: '#fa9424', red: '#e02938', gold: '#facd42', dark: '#1f1f1f', cheek: '#ff9eb3' },
    { id: 'reindeer', label: '麋鹿', emoji: '🦌', speed: 48, caramel: '#94572e', cream: '#edd1a8', antler: '#ebc76b', red: '#e02938', green: '#299e57', gold: '#facd42', dark: '#1f1f1f', cheek: '#ff9eb3' },
    { id: 'gingerbread', label: '姜饼人', emoji: '🧁', speed: 44, cookie: '#b86e36', icing: '#fdfdff', red: '#e02938', green: '#299e57', dark: '#1f1f1f', cheek: '#ff9eb3', white: '#fff3e6' },
    { id: 'polarBear', label: '北极熊', emoji: '🐻‍❄️', speed: 40, fur: '#fafbff', shade: '#d9e8f7', red: '#e02938', green: '#299e57', gold: '#facd42', dark: '#1f1f1f', cheek: '#ff9eb3' },
    { id: 'elf', label: '小精灵', emoji: '🧝', speed: 52, skin: '#ffd9bd', boots: '#5c331f', green: '#299e57', red: '#e02938', gold: '#facd42', dark: '#1f1f1f', cheek: '#ff9eb3' },
  ],

  plowStyles: [
    { body: '#fac224', trim: '#d99914', bedAccent: '#292e38', beacon: '#ff7314', glass: '#a8d6fa', blade: '#c2ccd9', bladeEdge: '#858f9e', label: '经典黄' },
    { body: '#db2933', trim: '#f5c73d', bedAccent: '#248a4d', beacon: '#ffdc47', glass: '#b8e6ff', blade: '#f0cc5c', bladeEdge: '#b88524', label: '圣诞红' },
    { body: '#bd7038', trim: '#fcf7f0', bedAccent: '#e63847', beacon: '#ff759e', glass: '#c2ebfa', blade: '#fbf2eb', bladeEdge: '#e03847', label: '姜饼糖' },
    { body: '#52b8f5', trim: '#dbeeff', bedAccent: '#337acb', beacon: '#aeefff', glass: '#e6faff', blade: '#d1effa', bladeEdge: '#6bb8eb', label: '冰晶雪' },
  ],

  garlandPalettes: [
    ['#ff3d38', '#ffc747', '#3dd666', '#ffe6ad'],
    ['#ffdb8f', '#ffb84d', '#ffedc7'],
    ['#9ee0ff', '#57b2ff', '#effaff'],
    ['#ff4d85', '#52eb8f', '#ffb3d9', '#faf6ff'],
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
const persistedSettings = persisted.settings || {}
for (const [key, value] of Object.entries(persistedSettings)) {
  const descriptor = Object.getOwnPropertyDescriptor(Cfg, key)
  if (!descriptor || descriptor.writable || descriptor.set) Cfg[key] = value
}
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
