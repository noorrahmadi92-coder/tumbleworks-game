// Tumbleworks — Crash Yard: the numbers that tune the whole game.
// One place for canvas size, gravity, part sizes and palette, so the
// physics, the levels and the renderer all agree without re-typing.

export const CFG = {
  // Canvas and playfield.
  W: 1280,
  H: 720,
  HUD_H: 46,
  TOOLBAR_Y: 632,
  GROUND_Y: 632,
  LEFT_WALL: 0,
  RIGHT_WALL: 1280,

  // Physics.
  GRAVITY: 1600, // px / s^2
  DT: 1 / 60, // fixed step, seconds
  ITERATIONS: 10, // stick-constraint passes per step
  DAMPING: 0.999, // verlet air drag per step
  GROUND_FRICTION: 0.25, // horizontal velocity kept per ground contact step
  WHEEL_FRICTION: 0.004, // wheels roll: almost no friction
  BALL_FRICTION: 0.12,
  REST_THRESHOLD: 120, // px/s impact speed that counts as a thud

  // Parts.
  BLOCK_SIZE: 56,
  BLOCK_MASS: 1,
  BEAM_MIN_LEN: 30,
  BEAM_BREAK: 1.4, // a beam snaps when stretched 40% past its rest length
  BEAM_SNAP: 26, // px: beam ends snap to a nearby joint
  WHEEL_R: 26,
  WHEEL_MASS: 2,
  BALL_R: 22,
  BALL_MASS: 6,
  BOMB_R: 14,
  BOMB_MASS: 1,
  BOMB_FUSE: 1.5, // seconds of fuse once play starts
  BOMB_RADIUS: 260,
  BOMB_POWER: 950, // px/s kick at the centre of the blast
  GRID: 10, // placement snaps to a 10 px grid

  // Scoring.
  DISPLACE_PX: 45, // a target part counts as down when its centre moves this far
  STAR_BONUS: 250,
  ALL_DOWN_BONUS: 100,
  BRIDGE_WIN: 500,
};

// The toolbar, in order. `key` is the hotkey, `kind` the part it spawns.
export const TOOLS = [
  { id: 'block', key: '1', label: 'Block', sub: 'wood crate' },
  { id: 'beam', key: '2', label: 'Beam', sub: 'drag A to B' },
  { id: 'wheel', key: '3', label: 'Wheel', sub: 'rolls' },
  { id: 'ball', key: '4', label: 'Iron Ball', sub: 'heavy' },
  { id: 'bomb', key: '5', label: 'Bomb', sub: 'boom' },
  { id: 'anchor', key: '6', label: 'Anchor', sub: 'bolted' },
  { id: 'eraser', key: '7', label: 'Eraser', sub: 'remove' },
];

// Modes: the three ways to play. `goal` is the one-line brief shown in the HUD.
export const MODES = {
  tower: {
    id: 'tower',
    name: 'Tower Takedown',
    goal: 'Knock the tower down — star on top is worth +250',
  },
  bridge: {
    id: 'bridge',
    name: 'Bridge the Gap',
    goal: 'Build a bridge, roll the wheel to the flag',
  },
  free: {
    id: 'free',
    name: 'Free Build',
    goal: 'Build tall, then hit QUAKE and see what stands',
  },
};

// Palette: flat, high-contrast materials that still read at contact-sheet size.
export const COLORS = {
  skyTop: '#7ec8e3',
  skyBottom: '#dcefb9',
  hillFar: '#9db98a',
  hillNear: '#7ba05b',
  groundTop: '#8a6b46',
  groundFill: '#6b4f30',
  groundLine: '#4e3820',
  wood: '#b07a3e',
  woodDark: '#8a5a28',
  woodLight: '#d29a5b',
  steel: '#9aa5ad',
  steelDark: '#6e7a83',
  iron: '#3c4450',
  ironLight: '#7d8a99',
  wheelTire: '#2b2b2b',
  wheelHub: '#d8b13c',
  bomb: '#1c1c22',
  fuse: '#e8a13c',
  anchor: '#5b6b7a',
  star: '#ffd94a',
  starDark: '#d9a400',
  flag: '#e5484d',
  hudBg: 'rgba(20, 28, 38, 0.88)',
  hudText: '#f2f5f7',
  hudDim: '#aeb9c2',
  toolbarBg: '#22303d',
  toolbarBtn: '#31424f',
  toolbarBtnSel: '#e8a13c',
  toolbarText: '#eef3f6',
  title: '#fff7d6',
  panelBg: 'rgba(18, 26, 34, 0.92)',
  accent: '#e8a13c',
  good: '#7fd07a',
  bad: '#e5484d',
};
