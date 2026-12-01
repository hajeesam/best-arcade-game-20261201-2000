// STARFORGE — the run's state and the wave plans that fill it.
// State is plain data: the sim mutates it, the renderer reads it, and a
// staging harness can build any moment of the game by calling the same
// functions the live game calls. Nothing here touches the DOM.

import { ARENA, BOSSES, BOSS_WAVES, BOONS, ECONOMY, FOES, PILOT, SCORING, TIMING } from './tune.js';
import { makeRng } from './rng.js';

export function newRun(seed = 7) {
  const rng = makeRng(seed);
  const run = {
    seed,
    rng,
    phase: 'title', // title | play | boon | over
    paused: false,
    time: 0,
    wave: 0,
    score: 0,
    chain: 0, // kills since the last hit, capped at 8
    chainClock: 0, // seconds since the last kill
    fever: 0, // seconds of FEVER left
    lives: ECONOMY.startLives,
    maxLives: ECONOMY.startLives,
    forgeHp: ECONOMY.forgeStartHp,
    forgeMax: ECONOMY.forgeStartHp,
    extraLifeGiven: new Set(),
    // The pilot. radius is set here on purpose: every collision in the sim
    // reads ship.radius, so a missing radius would silently disable damage.
    ship: {
      x: ARENA.width / 2,
      y: ARENA.height - 110,
      vx: 0,
      vy: 0,
      radius: PILOT.radius,
      fireClock: 0,
      mercy: 0,
      overdrive: 0,
    },
    // Aim lives on the state, not on the input: the sim aims the volley
    // from here, so a staged run aims exactly where the stage says.
    aimX: ARENA.width / 2,
    aimY: 200,
    foes: [],
    bolts: [], // player shots
    orbs: [], // enemy shots
    drops: [], // pickups drifting down
    sparks: [], // particles: sparks, smoke, floating score text
    callouts: [], // big centre-screen announcements
    boss: null,
    // Spawn queue for the current wave: { kind, at, x } sorted by time.
    queue: [],
    waveClock: 0,
    waveTotal: 0,
    waveKilled: 0,
    boonOffer: [],
    boonsOwned: [],
    twinBolts: 0,
    // Upgrade levels owned, keyed by boon key.
    boonLevels: {},
    kills: 0,
    grazes: 0,
    shotsFired: 0,
    overReason: '',
    finalScore: 0,
    // One-line log of what just happened, for the HUD's ticker.
    ticker: 'STARFORGE — defend the forge.',
  };
  return run;
}

// A wave's spawn plan, built from the seed: a trickle of foes that grows
// denser and meaner as the waves climb. Boss waves open with the boss's
// warning and then feed the boss a stream of small escorts.
export function planWave(run, wave) {
  const rng = run.rng;
  const plan = [];
  const bossIndex = BOSS_WAVES[wave];
  let t = 0.6;
  const count = 5 + wave * 3;
  for (let i = 0; i < count; i++) {
    let kind = 'mote';
    const roll = rng.next();
    if (wave >= 2 && roll < 0.2) kind = 'needle';
    else if (wave >= 3 && roll < 0.42) kind = 'wisp';
    else if (wave >= 4 && roll < 0.58) kind = 'spitter';
    else if (wave >= 5 && roll < 0.72) kind = 'bulwark';
    plan.push({ kind, at: t, x: rng.range(70, ARENA.width - 70) });
    t += rng.range(0.55, 1.15) * Math.max(0.55, 1 - wave * 0.06);
  }
  if (bossIndex !== undefined) {
    // The boss arrives after the first few escorts, so the player is warm.
    plan.push({ kind: 'boss', at: 2.4, boss: bossIndex });
    // A thin escort stream keeps the boss fight from going quiet.
    for (let i = 0; i < 4 + wave; i++) {
      plan.push({ kind: 'mote', at: 6 + i * rng.range(2.2, 3.4), x: rng.range(70, ARENA.width - 70) });
    }
  }
  plan.sort((a, b) => a.at - b.at);
  return plan;
}

export function startWave(run, wave) {
  run.wave = wave;
  run.waveClock = 0;
  run.waveKilled = 0;
  run.queue = planWave(run, wave);
  run.waveTotal = run.queue.filter((s) => s.kind !== 'boss').length;
  run.boss = null;
  run.phase = 'play';
  run.callouts = [{ text: `WAVE ${wave} OF 7`, sub: waveName(wave), left: TIMING.waveCalloutSeconds }];
  if (BOSS_WAVES[wave] !== undefined) {
    run.callouts.push({ text: 'WARNING', sub: BOSSES[BOSS_WAVES[wave]].name, left: TIMING.bossWarnSeconds });
  }
}

export function waveName(wave) {
  const names = {
    1: 'first light',
    2: 'the drift thickens',
    3: 'VEX wakes',
    4: 'static on the wind',
    5: 'SISTER STATIC sings',
    6: 'the long dark',
    7: 'THE HOLLOW KING',
  };
  return names[wave] || '';
}

// Roll three distinct boons for the between-wave choice.
export function offerBoons(run) {
  const pool = [...BOONS];
  const offer = [];
  while (offer.length < 3 && pool.length > 0) {
    const i = Math.floor(run.rng.next() * pool.length);
    offer.push(pool.splice(i, 1)[0]);
  }
  run.boonOffer = offer;
  run.phase = 'boon';
  run.callouts = [];
}

// Apply a chosen boon and resume play.
export function takeBoon(run, key) {
  const boon = BOONS.find((b) => b.key === key);
  if (!boon) return;
  run.boonsOwned.push(key);
  run.boonLevels[key] = (run.boonLevels[key] || 0) + 1;
  if (key === 'aegis') {
    run.maxLives = Math.min(ECONOMY.maxLives, run.maxLives + 1);
    run.lives = Math.min(run.maxLives, run.lives + 1);
  }
  if (key === 'twin') run.twinBolts = (run.twinBolts || 0) + 1;
  run.ticker = `FORGE BOON — ${boon.name}.`;
  run.forgeHp = Math.min(run.forgeMax, run.forgeHp + 1);
  run.forgeMax = Math.min(ECONOMY.forgeMaxHp, run.forgeMax + 1);
  startWave(run, run.wave + 1);
}

// Spawn one foe of a kind at the top or the sides — never from the floor,
// where it would land on the forge the instant it appears.
export function spawnFoe(run, kind, x) {
  const def = FOES[kind];
  const foe = {
    kind,
    x: x ?? run.rng.range(60, ARENA.width - 60),
    y: -30,
    vx: 0,
    vy: def.speed,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    value: def.value,
    seed: run.rng.next() * Math.PI * 2,
    clock: 0,
    fireClock: run.rng.range(1.2, 2.4),
    grazed: false,
    diving: false,
  };
  // Needles sometimes enter from a side edge instead, low and fast.
  if (kind === 'needle' && run.rng.chance(0.35)) {
    foe.x = run.rng.chance(0.5) ? -20 : ARENA.width + 20;
    foe.y = run.rng.range(120, 320);
    foe.vx = foe.x < 0 ? def.speed * 1.4 : -def.speed * 1.4;
    foe.vy = def.speed * 0.4;
  }
  run.foes.push(foe);
  return foe;
}

export function spawnBoss(run, bossIndex) {
  const def = BOSSES[bossIndex];
  const boss = {
    boss: true,
    kind: def.key,
    name: def.name,
    title: def.title,
    x: ARENA.width / 2,
    y: -80,
    vx: 0,
    vy: 46,
    hp: def.hp,
    maxHp: def.hp,
    radius: def.radius,
    value: def.value,
    seed: run.rng.next() * Math.PI * 2,
    clock: 0,
    fireClock: 1.4,
    attackClock: 3.2,
    phase: 1,
    entering: true,
    grazed: false,
  };
  run.boss = boss;
  run.foes.push(boss);
  run.ticker = `${def.name} — ${def.title}.`;
  return boss;
}

// Score a kill: chain climbs, FEVER tops out at chain 8, BRAVE pays double
// while the pilot is on her last heart. Returns the points awarded.
export function awardKill(run, value) {
  run.chain = Math.min(8, run.chain + 1);
  run.chainClock = 0;
  if (run.chain === 8 && run.fever <= 0) {
    run.fever = SCORING.feverSeconds;
    run.ticker = 'FEVER! Double points — keep the chain alive!';
  }
  let mult = SCORING.chainSteps[run.chain] ?? 1;
  if (run.fever > 0) mult *= SCORING.feverMultiplier;
  if (run.lives === 1) mult *= SCORING.braveMultiplier; // BRAVE
  const pts = Math.round(value * mult);
  run.score += pts;
  run.kills += 1;
  for (const at of ECONOMY.extraLifeAt) {
    if (run.score >= at && !run.extraLifeGiven.has(at)) {
      run.extraLifeGiven.add(at);
      if (run.lives < run.maxLives) {
        run.lives += 1;
        run.ticker = `EXTRA LIFE — ${at.toLocaleString('en-US')} points!`;
      }
    }
  }
  return pts;
}

export function endRun(run, reason) {
  run.phase = 'over';
  run.overReason = reason;
  run.finalScore = run.score;
  run.boss = null;
}

export function resetRun(run) {
  const seed = run.seed;
  const fresh = newRun(seed);
  for (const k of Object.keys(fresh)) run[k] = fresh[k];
  startWave(run, 1);
}
