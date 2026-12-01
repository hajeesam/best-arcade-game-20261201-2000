// STARFORGE — every tuning number, colour and table in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 330,
  fireInterval: 0.16,
  bulletSpeed: 580,
  bulletRadius: 5,
  invulnerable: 2.0,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;
export const FORGE_HP_START = 5;
export const FORGE_HP_MAX = 5;

/** Chain multiplier: each kill adds one, up to CHAIN_MAX; it decays after CHAIN_HOLD. */
export const CHAIN_MAX = 8;
export const CHAIN_HOLD = 4.0;
/** Reaching the top chain lights FEVER: double points for FEVER_SECONDS. */
export const FEVER_SECONDS = 10;
/** A kill closer than BRAVE_RANGE pays double. A bullet that misses this close grazes. */
export const BRAVE_RANGE = 95;
export const GRAZE_RANGE = 26;
export const GRAZE_POINTS = 25;

/** Extra life at these scores (once each, while lives are below the cap). */
export const EXTRA_LIFE_AT = [25000, 60000];

export const ENEMY = {
  dart:    { name: 'Spark Dart',    hp: 1, speed: 165, radius: 11, score: 50,  color: '#ffb02e', shoot: 0 },
  weaver:  { name: 'Ember Weaver',  hp: 2, speed: 95,  radius: 13, score: 100, color: '#c77dff', shoot: 2.4 },
  splitter:{ name: 'Mote Splitter', hp: 2, speed: 75,  radius: 14, score: 120, color: '#2ec4b6', shoot: 0 },
  mote:    { name: 'Mote',          hp: 1, speed: 130, radius: 8,  score: 25,  color: '#7fe7d8', shoot: 0 },
  bulwark: { name: 'Slag Bulwark',  hp: 6, speed: 48,  radius: 18, score: 250, color: '#ff5964', shoot: 3.2 },
  wisp:    { name: 'Hollow Wisp',   hp: 1, speed: 115, radius: 10, score: 150, color: '#a8e6ff', shoot: 2.0 },
};

export const BOSS = {
  vex: {
    name: 'VEX, THE HOLLOW MAW', hp: 130, radius: 48, score: 5000, color: '#ff5964',
    phases: ['SPITS EMBER SPRAY', 'CALLS THE DARTS', 'CHARGES THE FORGE'],
  },
  static: {
    name: 'SISTER STATIC', hp: 190, radius: 52, score: 7500, color: '#c77dff',
    phases: ['TWIN ORBS', 'LIGHTNING WALTZ', 'STORM SPIRAL'],
  },
  king: {
    name: 'THE HOLLOW KING', hp: 280, radius: 60, score: 10000, color: '#ffd166',
    phases: ['CROWN OF EMBERS', 'THE COURT GATHERS', 'ENRAGED'],
  },
};

/** Wave table: what trickles in, and which boss closes waves 3, 5 and 7. */
export const WAVES = [
  { dart: 6, weaver: 3, splitter: 0, bulwark: 0, wisp: 0, boss: null },
  { dart: 8, weaver: 5, splitter: 2, bulwark: 0, wisp: 0, boss: null },
  { dart: 4, weaver: 2, splitter: 0, bulwark: 0, wisp: 0, boss: 'vex' },
  { dart: 10, weaver: 6, splitter: 3, bulwark: 2, wisp: 0, boss: null },
  { dart: 4, weaver: 3, splitter: 0, bulwark: 1, wisp: 4, boss: 'static' },
  { dart: 12, weaver: 8, splitter: 4, bulwark: 3, wisp: 4, boss: null },
  { dart: 6, weaver: 4, splitter: 2, bulwark: 2, wisp: 4, boss: 'king' },
];

export const TOTAL_WAVES = WAVES.length;

/** Forge boons offered between waves: pick one of three. */
export const UPGRADES = [
  { id: 'twin',   name: 'Twin Hammer',  desc: 'Fire two star-bolts side by side.', max: 1 },
  { id: 'wide',   name: 'Wide Arc',     desc: '+2 bolts fanned out on every shot.', max: 2 },
  { id: 'rapid',  name: 'Rapid Forge',  desc: 'Shoot 30% faster.', max: 3 },
  { id: 'rounds', name: 'Ember Rounds', desc: 'Each bolt hits twice as hard.', max: 2 },
  { id: 'shield', name: 'Shield Ring',  desc: 'Block one hit every wave.', max: 2 },
  { id: 'magnet', name: 'Magnet Coil',  desc: 'Pickups fly to Kessa from afar.', max: 1 },
  { id: 'keeper', name: 'Chain Keeper', desc: 'Your chain fades half as fast.', max: 2 },
  { id: 'boots',  name: 'Swift Boots',  desc: 'Move 20% faster.', max: 2 },
];

export const PALETTE = {
  backdropTop: '#0b0e1e',
  backdropBottom: '#1a1030',
  forgeGlow: '#ff7b24',
  star: '#e8ecff',
  player: '#ffd166',
  playerCore: '#fff3c4',
  bullet: '#ffe66d',
  enemyBullet: '#ff5964',
  panel: 'rgba(10, 12, 26, 0.82)',
  panelEdge: '#3a3f6b',
  text: '#f4f1e6',
  muted: '#9aa0c3',
  gold: '#ffd166',
  danger: '#ff5964',
  good: '#2ec4b6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starforge.best';
