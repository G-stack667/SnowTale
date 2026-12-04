// 从原 macOS Cfg 参数迁移的 Windows 端默认值。
export const Cfg = {
  targetFlakes: 340,
  flakeSizeScale: 1.0,
  windBias: 0,
  driftDepth: 24,
  gravity: 900,
  maxClumps: 900,
  ballStartRadius: 3,
  ballMaxRadius: 28,
  maxBalls: 20,
  dockGain: 3.0,

  snowballsEnabled: true,
  dockBuddyEnabled: true,
  buddyCounts: [1, 1, 1, 1, 1, 1],
  plowStyle: 0,
  plowSpeedScale: 1.0,
  cleanupThreshold: 0.8,
  sweepDuration: 7.0,
  sweepInterval: 180,

  garlandsEnabled: true,
  garlandPreset: 0,
  garlandTwinkle: 0.45,

  christmasTreesEnabled: true,
  reindeerInterval: 600,
  santaWithReindeer: true,
  reindeerFlightDuration: 9.0,

  buddies: [
    { id: 'puppy', label: '小狗', speed: 46, color: '#f8f9fc' },
    { id: 'penguin', label: '企鹅', speed: 38, color: '#24355c' },
    { id: 'reindeer', label: '麋鹿', speed: 48, color: '#94572e' },
    { id: 'gingerbread', label: '姜饼人', speed: 44, color: '#b86e36' },
    { id: 'polarBear', label: '北极熊', speed: 40, color: '#eef3f8' },
    { id: 'elf', label: '小精灵', speed: 52, color: '#2f9e57' },
  ],

  plowStyles: [
    { body: '#e8b923', cabin: '#4b3b20' },
    { body: '#d92638', cabin: '#5c1620' },
    { body: '#f2c79b', cabin: '#8a4b26' },
    { body: '#bfe8ff', cabin: '#3f7d9a' },
  ],

  garlandPalettes: [
    ['#ff3d38', '#ffc747', '#3dc766', '#ffe6ad'],
    ['#ffdb8f', '#ffb84d', '#ffedc7'],
    ['#9ee0ff', '#57b2ff', '#effaff'],
    ['#ff4d85', '#52ebb8', '#ffb3d9', '#faf6ff'],
  ],
}
