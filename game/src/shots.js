// The screenshot scenes behind ?shot=cover|fever|upgrade|over. Each one plays the
// real rules forward from a fresh world, steered by an autopilot, so the frame is
// what a real game looks like — the same seed always gives the same frame.
// The autopilot aims at the nearest foe, fires constantly, and flees bullets and
// bodies; the reckless one (for the game-over scene) charges straight at the swarm.

import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_UPGRADE } from './world.js';
import { applyUpgrade } from './upgrades.js';

/** The careful pilot: aim at the nearest foe, dodge what is close. */
function carefulPilot(s) {
  const p = s.player;
  let moveX = 0;
  let moveY = 0;
  // Flee enemy orbs and bodies that are close.
  for (const b of s.enemyBullets) {
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 130 && d > 1) {
      moveX += (dx / d) * (1 - d / 130);
      moveY += (dy / d) * (1 - d / 130);
    }
  }
  for (const e of s.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 90 && d > 1) {
      moveX += (dx / d) * (1 - d / 90) * 1.4;
      moveY += (dy / d) * (1 - d / 90) * 1.4;
    }
  }
  // Drift back toward the middle of the arena when nothing threatens.
  moveX += (FIELD.width / 2 - p.x) * 0.0006;
  moveY += ((FIELD.height - 180) - p.y) * 0.0006;
  const len = Math.hypot(moveX, moveY);
  if (len > 1) {
    moveX /= len;
    moveY /= len;
  }
  // Aim at the nearest foe (boss first), leading the shot by its flight time.
  let target = s.boss || null;
  let best = Infinity;
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  let aimX = p.x;
  let aimY = p.y - 100;
  if (target) {
    const flight = best / 580;
    aimX = target.x + (target.vx || 0) * flight;
    aimY = target.y + (target.vy || 0) * flight;
  }
  return {
    moveX,
    moveY,
    aimX,
    aimY,
    firing: true,
  };
}

/** The reckless pilot: charge the nearest foe and never shoot — it can only
 * kill by ramming, trading a life for each kill, as a hurried player does. */
function recklessPilot(s) {
  const p = s.player;
  let target = null;
  let best = Infinity;
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  if (!target) return { moveX: 0, moveY: 0, aimX: p.x, aimY: p.y - 100, firing: false };
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { moveX: dx / len, moveY: dy / len, aimX: target.x, aimY: target.y, firing: false };
}

/** Run the sim for `seconds` with `pilot`, or until `stop(state)` says to freeze.
 * A wave clear opens the forge-boon screen, which pauses the sim: the pilot
 * takes the first card so the run flows on into the next wave. */
function runFor(api, seconds, pilot, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    api.step(STEP, pilot(api.state));
    if (api.state.screen === SCREEN_UPGRADE) api.chooseUpgrade(0);
    if (stop && stop(api.state)) break;
  }
}

/** Build the named scene in the world `api` and return the screen to draw. */
export function stageShot(name, api) {
  const s = api.state;

  if (name === 'fever') {
    // Wave 5 mid-fight: SISTER STATIC at 40%, chain at the top, FEVER lit.
    api.reset(7);
    api.startGame();
    applyUpgrade(s, 'twin');
    applyUpgrade(s, 'rapid');
    applyUpgrade(s, 'wide');
    runFor(api, 240, carefulPilot, (st) => st.wave >= 5 && st.boss);
    if (!s.boss || s.screen !== SCREEN_PLAY) {
      // The pilot fell short: build the wave-5 fight directly, then let it breathe.
      api.reset(7);
      api.startGame();
      applyUpgrade(s, 'twin');
      applyUpgrade(s, 'rapid');
      applyUpgrade(s, 'wide');
      s.wave = 5;
      s.screen = SCREEN_PLAY;
      api.startWave(5);
    }
    s.chain = 8;
    s.chainTimer = 4;
    s.feverTimer = 8;
    s.score = 31900;
    s.upgrades = { twin: 1, rapid: 1, wide: 1 };
    if (s.boss) s.boss.hp = s.boss.maxHp * 0.4;
    api.summon('wisp', 3);
    api.summon('weaver', 2);
    runFor(api, 2.5, carefulPilot, null);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'upgrade') {
    // Wave 2 cleared by the careful pilot: the three forge boons on offer.
    api.reset(7);
    api.startGame();
    applyUpgrade(s, 'twin');
    runFor(api, 200, carefulPilot, (st) => st.screen === SCREEN_UPGRADE);
    if (s.screen !== SCREEN_UPGRADE) {
      // The pilot fell short: build the moment directly, then let it breathe.
      api.reset(7);
      api.startGame();
      s.callouts = [];
      s.wave = 2;
      s.score = 8450;
      s.kills = 41;
      s.upgrades = { twin: 1 };
      s.upgradeChoices = [
        { id: 'wide', name: 'Wide Arc', desc: '+2 bolts fanned out on every shot.' },
        { id: 'shield', name: 'Shield Ring', desc: 'Block one hit every wave.' },
        { id: 'keeper', name: 'Chain Keeper', desc: 'Your chain fades half as fast.' },
      ];
      s.screen = SCREEN_UPGRADE;
    }
    return { screen: SCREEN_UPGRADE };
  }

  if (name === 'over') {
    // The reckless pilot charges the swarm and is caught, as a hurried player is.
    api.reset(7);
    api.startGame();
    runFor(api, 600, recklessPilot, (st) => st.screen === SCREEN_OVER);
    if (s.screen !== SCREEN_OVER) {
      // Force the ending the pilot escaped: one life, no shield of invulnerability,
      // and five orbs closing in from every side.
      s.lives = 1;
      s.player.invuln = 0;
      const p = s.player;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        s.enemyBullets.push({
          x: p.x + Math.cos(a) * 220, y: p.y + Math.sin(a) * 220,
          vx: -Math.cos(a) * 200, vy: -Math.sin(a) * 200, radius: 6, t: 0,
        });
      }
      runFor(api, 3, recklessPilot, (st) => st.screen === SCREEN_OVER);
    }
    return { screen: SCREEN_OVER };
  }

  // cover (default): wave 3, VEX at half health, chain x6, the forge at stake.
  api.reset(7);
  api.startGame();
  applyUpgrade(s, 'twin');
  applyUpgrade(s, 'rapid');
  applyUpgrade(s, 'shield');
  runFor(api, 240, carefulPilot, (st) => st.wave >= 3 && st.boss);
  if (!s.boss || s.screen !== SCREEN_PLAY) {
    // The pilot fell short: build the boss fight directly, then let it breathe.
    api.reset(7);
    api.startGame();
    applyUpgrade(s, 'twin');
    applyUpgrade(s, 'rapid');
    s.wave = 3;
    s.score = 12480;
    s.kills = 58;
    s.chain = 6;
    s.chainTimer = 4;
    s.upgrades = { twin: 1, rapid: 1, shield: 1 };
    s.shield = 1;
    s.screen = SCREEN_PLAY;
    api.startWave(3);
    if (s.boss) s.boss.hp = s.boss.maxHp * 0.55;
    runFor(api, 2, carefulPilot, null);
    return { screen: SCREEN_PLAY };
  }
  s.chain = 6;
  s.chainTimer = 4;
  s.score = Math.max(s.score, 12480);
  s.boss.hp = s.boss.maxHp * 0.55;
  api.summon('dart', 3);
  api.summon('weaver', 2);
  runFor(api, 0.8, carefulPilot, null);
  return { screen: SCREEN_PLAY };
}
