// STARFORGE — tuning table.
// Every number the simulation reads lives here, in one place, so a balance
// pass never has to hunt through the update loop. Values are mine: picked by
// feel in the staging harness, not copied from any other build.

export const ARENA = {
  width: 1280,
  height: 720,
  // The forge sits on the floor; anything that touches it hurts it.
  floorY: 688,
  // Player may not fly above this line; the top strip is the HUD's.
  ceilingY: 96,
};

export const PILOT = {
  radius: 13,
  speed: 330, // px per second, base
  fireInterval: 0.16, // seconds between volleys
  bulletSpeed: 640,
  bulletDamage: 1,
  // Brief mercy after a hit so one mistake is not two deaths.
  mercySeconds: 1.6,
  // How close an enemy bullet must pass to count as a graze.
  grazeBand: 26,
};

export const ECONOMY = {
  startLives: 3,
  maxLives: 5,
  // Score milestones that forge an extra heart.
  extraLifeAt: [25000, 60000],
  forgeStartHp: 5,
  forgePerWave: 1,
  forgeMaxHp: 9,
};

// Chain: each kill without taking a hit raises the chain one step, to x8.
// FEVER starts the moment the chain tops out; BRAVE doubles points while
// the pilot flies on her last heart.
export const SCORING = {
  chainMax: 8,
  chainSteps: [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8],
  feverSeconds: 6,
  feverMultiplier: 2,
  braveMultiplier: 2,
  grazePoints: 25,
  emberPoints: 100,
  // Chain bleeds away if the pilot stops killing for this long.
  chainIdleSeconds: 4,
};

// Enemy kinds. hp is in bullet hits; value is the base score of a kill.
export const FOES = {
  mote: { hp: 1, value: 50, radius: 12, speed: 70, score: 50 },
  needle: { hp: 1, value: 80, radius: 10, speed: 150, score: 80 },
  wisp: { hp: 2, value: 120, radius: 13, speed: 95, score: 120 },
  bulwark: { hp: 6, value: 250, radius: 24, speed: 42, score: 250 },
  spitter: { hp: 3, value: 180, radius: 14, speed: 60, score: 180 },
};

// Bosses, in the order they guard the forge. Each fights in three phases;
// phase thresholds are fractions of max hp. hp is in bullet hits.
export const BOSSES = [
  {
    key: 'vex',
    name: 'VEX',
    title: 'Herald of the Hollow',
    hp: 130,
    radius: 46,
    phases: [1.0, 0.66, 0.33],
    value: 5000,
  },
  {
    key: 'static',
    name: 'SISTER STATIC',
    title: 'Choir of Broken Glass',
    hp: 210,
    radius: 52,
    phases: [1.0, 0.66, 0.33],
    value: 9000,
  },
  {
    key: 'king',
    name: 'THE HOLLOW KING',
    title: 'He Who Forgets the Forge',
    hp: 320,
    radius: 60,
    phases: [1.0, 0.66, 0.33],
    value: 15000,
  },
];

// Which wave each boss closes. Wave numbers are 1-based.
export const BOSS_WAVES = { 3: 0, 5: 1, 7: 2 };

// The eight forge boons. Between waves the pilot picks one of three.
export const BOONS = [
  { key: 'twin', name: 'TWIN COIL', blurb: '+1 bolt per volley' },
  { key: 'heavy', name: 'HEAVY ROUNDS', blurb: '+1 damage per bolt' },
  { key: 'sails', name: 'SWIFT SAILS', blurb: '+18% flight speed' },
  { key: 'magnet', name: 'MAGNET HEART', blurb: 'Embers fly to you' },
  { key: 'aegis', name: 'AEGIS PLATING', blurb: '+1 max heart, mend 1' },
  { key: 'keeper', name: 'CHAIN KEEPER', blurb: 'Chain fades half as fast' },
  { key: 'hoard', name: 'EMBER HOARD', blurb: 'Embers pay +50 more' },
  { key: 'core', name: 'OVERDRIVE CORE', blurb: 'Overdrive lasts twice as long' },
];

export const PICKUPS = {
  ember: { radius: 9, fallSpeed: 90 },
  heart: { radius: 12, fallSpeed: 70 },
  star: { radius: 13, fallSpeed: 70 },
};

// Overdrive: a star pickup's gift — faster fire, wider spread, brief shield.
export const OVERDRIVE = { seconds: 8, fireScale: 0.55, spreadBolts: 2 };

export const TIMING = {
  step: 1 / 60, // fixed simulation step, seconds
  waveCalloutSeconds: 2.2,
  intermissionSeconds: 1.2,
  bossWarnSeconds: 1.8,
};
