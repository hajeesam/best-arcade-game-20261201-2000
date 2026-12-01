// STARFORGE — screenshot staging.
// Every screenshot is a real moment of the real simulation: the stage
// functions drive the same step() the player drives, with a scripted pilot
// at the controls, and freeze the run when the moment looks right. Nothing
// here poses a fake frame — if the pilot cannot reach a moment, the stage
// fails loudly instead of faking it.

import { ARENA, TIMING } from './tune.js';
import { makeInput } from './keys.js';
import { endRun, newRun, resetRun, startWave } from './state.js';
import { step } from './sim.js';

// A careful pilot: aims at the nearest foe, leading it by the bolt's flight
// time, and keeps a respectful distance from incoming orbs.
function carefulPilot(run, input) {
  const ship = run.ship;
  // Aim: nearest foe, led by flight time. Escorts first: the boss is a
  // wall of health, and the chain is built on the small fry.
  let candidates = run.foes.filter((f) => f.boss !== true);
  if (candidates.length === 0) candidates = run.foes;
  let best = null;
  let bestD = Infinity;
  for (const foe of candidates) {
    const d = (foe.x - ship.x) ** 2 + (foe.y - ship.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = foe;
    }
  }
  if (best) {
    const flight = Math.sqrt(bestD) / 640;
    input.aimX = best.x + (best.vx || 0) * flight;
    input.aimY = best.y + (best.vy || 0) * flight;
  }
  input.firing = true;
  // Move: hold a line under the fight, sidestepping orbs that come close.
  let mx = 0;
  let my = 0;
  const wantX = best ? Math.max(80, Math.min(ARENA.width - 80, best.x)) : ARENA.width / 2;
  if (ship.x < wantX - 12) mx = 1;
  else if (ship.x > wantX + 12) mx = -1;
  if (ship.y < 500) my = 1;
  else if (ship.y > 560) my = -1;
  for (const o of run.orbs) {
    const dx = o.x - ship.x;
    const dy = o.y - ship.y;
    if (dx * dx + dy * dy < 110 * 110) {
      mx = dx > 0 ? -1 : 1;
      my = dy > 0 ? -1 : 1;
    }
  }
  input.held.clear();
  if (mx < 0) input.held.add('ArrowLeft');
  if (mx > 0) input.held.add('ArrowRight');
  if (my < 0) input.held.add('ArrowUp');
  if (my > 0) input.held.add('ArrowDown');
}

// A reckless pilot: never fires, flies straight into the thick of it.
function recklessPilot(run, input) {
  const ship = run.ship;
  input.firing = false;
  input.aimX = ship.x;
  input.aimY = ship.y - 100;
  input.held.clear();
  input.held.add('ArrowUp');
  if (run.foes.length > 0) {
    const foe = run.foes[0];
    if (foe.x > ship.x + 8) input.held.add('ArrowRight');
    else if (foe.x < ship.x - 8) input.held.add('ArrowLeft');
  }
}

// Run the sim for up to `maxSeconds`, stopping early when `done(run)` is true.
function drive(run, input, pilot, maxSeconds, done) {
  const steps = Math.ceil(maxSeconds / TIMING.step);
  for (let i = 0; i < steps; i++) {
    pilot(run, input);
    step(run, input, null, TIMING.step);
    input.endFrame();
    if (done && done(run)) return true;
    if (run.phase === 'over' || run.phase === 'boon') return false;
  }
  return !!(done && done(run));
}

// Cover: wave 3, VEX on the field still strong, chain at 6, sky busy.
export function stageCover(seed = 7) {
  const run = newRun(seed);
  const input = makeInput();
  resetRun(run);
  startWave(run, 3);
  const ok = drive(run, input, carefulPilot, 120, (r) => r.boss && !r.boss.entering && r.chain >= 6 && r.foes.length >= 4);
  if (!ok) throw new Error('stageCover: pilot could not reach the cover moment');
  return run;
}

// Fever: wave 5, SISTER STATIC up, chain at 8, FEVER burning.
export function stageFever(seed = 11) {
  const run = newRun(seed);
  const input = makeInput();
  resetRun(run);
  startWave(run, 5);
  const ok = drive(run, input, carefulPilot, 120, (r) => r.boss && r.fever > 4 && r.foes.length >= 6);
  if (!ok) throw new Error('stageFever: pilot could not reach the fever moment');
  return run;
}

// Upgrade: wave 2 cleared, the forge offering three boons.
export function stageUpgrade(seed = 7) {
  const run = newRun(seed);
  const input = makeInput();
  resetRun(run);
  startWave(run, 2);
  // Clear the wave by hand: the pilot earns the offer by playing, but the
  // stage only needs the offer itself — kill the queue and the sky.
  const ok = drive(run, input, carefulPilot, 120, (r) => r.phase === 'boon');
  if (!ok) throw new Error('stageUpgrade: wave 2 never cleared');
  return run;
}

// Over: the reckless pilot flies straight into wave 3 — boss orbs and rams
// do the work. Wave 1 is too gentle: ramming clears it before it kills.
export function stageOver(seed = 7) {
  const run = newRun(seed);
  const input = makeInput();
  resetRun(run);
  startWave(run, 3);
  const ok = drive(run, input, recklessPilot, 90, (r) => r.phase === 'over');
  if (!ok) throw new Error('stageOver: reckless pilot survived wave 3');
  return run;
}

// Build any named scene. Throws on an unknown name.
export function stageScene(name, seed) {
  switch (name) {
    case 'cover':
      return stageCover(seed);
    case 'fever':
      return stageFever(seed);
    case 'upgrade':
      return stageUpgrade(seed);
    case 'over':
      return stageOver(seed);
    default:
      throw new Error(`unknown scene: ${name}`);
  }
}

// A short report of a staged run, for the capture log.
export function sceneReport(run) {
  return {
    phase: run.phase,
    wave: run.wave,
    score: run.score,
    chain: run.chain,
    fever: +run.fever.toFixed(1),
    lives: run.lives,
    forgeHp: run.forgeHp,
    foes: run.foes.length,
    boss: run.boss ? `${run.boss.name} ${run.boss.hp}/${run.boss.maxHp} phase ${run.boss.phase}` : null,
    kills: run.kills,
    grazes: run.grazes,
    overReason: run.overReason || null,
    finalScore: run.finalScore,
  };
}

export { carefulPilot, recklessPilot };
