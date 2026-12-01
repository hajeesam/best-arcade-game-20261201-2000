// Every foe in STARFORGE: five swarm kinds with their own movement and shot, and
// three named bosses with three phases each. Enemies are plain objects; their
// `update` runs in world.js, their shape is drawn in render.js.

import { BOSS, ENEMY, FIELD } from './config.js';
import { chance, pick, range } from './random.js';

/** A fresh swarm enemy of `kind`, entering from the top or a side edge: never from
 * the forge line at the bottom, where it would strike the forge on arrival. */
export function makeEnemy(kind, rng) {
  const def = ENEMY[kind];
  const edge = Math.floor(rng() * 3);
  let x;
  let y;
  if (edge === 0) { x = range(rng, 60, FIELD.width - 60); y = -30; }
  else if (edge === 1) { x = -30; y = range(rng, 90, FIELD.height - 120); }
  else { x = FIELD.width + 30; y = range(rng, 90, FIELD.height - 120); }
  return {
    kind,
    name: def.name,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    score: def.score,
    color: def.color,
    shootEvery: def.shoot,
    fireCd: range(rng, 1.0, 2.5),
    t: 0,
    seed: rng(),
    hopCd: 1.5,
    boss: false,
    phase: 1,
  };
}

/** A fresh boss of `key` (vex | static | king), centre-top, at full health. */
export function makeBoss(key, rng) {
  const def = BOSS[key];
  return {
    kind: key,
    name: def.name,
    x: FIELD.width / 2,
    y: 150,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    score: def.score,
    color: def.color,
    shootEvery: 0,
    fireCd: 2.0,
    t: 0,
    seed: rng(),
    hopCd: 0,
    boss: true,
    phase: 1,
    phases: def.phases,
    attack: 0,
    attackCd: 2.2,
    chargeVx: 0,
    chargeVy: 0,
  };
}

/** Where an enemy bullet starts, aimed at the player. */
function aimedShot(enemy, player, speed) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: enemy.x, y: enemy.y, vx: (dx / len) * speed, vy: (dy / len) * speed, radius: 6, t: 0 };
}

/** Steer one swarm enemy for `dt`; may push bullets into `shots`. */
export function updateEnemy(enemy, dt, world, shots) {
  const player = world.player;
  const rng = world.rng;
  enemy.t += dt;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;

  if (enemy.kind === 'dart') {
    // A Spark Dart dives straight at Kessa, fast and dumb. If it slips past her
    // it strikes the forge itself — shoot the divers down.
    enemy.vx = (dx / dist) * ENEMY.dart.speed;
    enemy.vy = (dy / dist) * ENEMY.dart.speed;
  } else if (enemy.kind === 'weaver') {
    // An Ember Weaver sways side to side, holds a line mid-field, spitting orbs.
    const holdY = 170 + enemy.seed * 220;
    enemy.vx = Math.sin(enemy.t * 2.2 + enemy.seed * 9) * 130;
    enemy.vy = enemy.y < holdY ? ENEMY.weaver.speed : 0;
    enemy.fireCd -= dt;
    if (enemy.fireCd <= 0 && dist < 520) {
      shots.push(aimedShot(enemy, player, 150));
      enemy.fireCd = ENEMY.weaver.shoot;
    }
  } else if (enemy.kind === 'splitter') {
    // A Mote Splitter drifts down to a hold line, slow and fat.
    const holdY = 200 + enemy.seed * 200;
    enemy.vx = Math.sin(enemy.t * 1.1 + enemy.seed * 7) * 55;
    enemy.vy = enemy.y < holdY ? ENEMY.splitter.speed : 0;
  } else if (enemy.kind === 'mote') {
    // A spent spark: dives at Kessa, fizzles out at the forge line.
    enemy.vx = (dx / dist) * ENEMY.mote.speed;
    enemy.vy = (dy / dist) * ENEMY.mote.speed;
    if (enemy.y > FIELD.height - 18) return false;
  } else if (enemy.kind === 'bulwark') {
    // A Slag Bulwark grinds down to a hold line and fires aimed slugs.
    const holdY = 150 + enemy.seed * 160;
    enemy.vx = (dx / dist) * ENEMY.bulwark.speed * 0.4;
    enemy.vy = enemy.y < holdY ? ENEMY.bulwark.speed : 0;
    enemy.fireCd -= dt;
    if (enemy.fireCd <= 0 && dist < 560) {
      shots.push(aimedShot(enemy, player, 190));
      enemy.fireCd = ENEMY.bulwark.shoot;
    }
  } else if (enemy.kind === 'wisp') {
    // A Hollow Wisp blinks in short hops and snipes.
    enemy.hopCd -= dt;
    if (enemy.hopCd <= 0) {
      enemy.x += range(rng, -90, 90);
      enemy.y += range(rng, -50, 70);
      enemy.x = Math.max(30, Math.min(FIELD.width - 30, enemy.x));
      enemy.y = Math.max(90, Math.min(FIELD.height - 140, enemy.y));
      enemy.hopCd = 1.6;
    }
    enemy.fireCd -= dt;
    if (enemy.fireCd <= 0 && dist < 480) {
      shots.push(aimedShot(enemy, player, 210));
      enemy.fireCd = ENEMY.wisp.shoot;
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // Only a diving Spark Dart strikes the forge: the rest hold their lines.
  if (enemy.kind === 'dart' && enemy.y > FIELD.height - 18) {
    world.forgeHit(enemy);
    return false;
  }
  return true;
}

/** Steer one boss for `dt`; phases flip at two-thirds and one-third health. */
export function updateBoss(boss, dt, world, shots) {
  const player = world.player;
  const rng = world.rng;
  boss.t += dt;
  const frac = boss.hp / boss.maxHp;
  boss.phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;

  // The boss hovers near the top, swaying; in phase 3 it hunts.
  const homeX = FIELD.width / 2 + Math.sin(boss.t * 0.6) * 260;
  const homeY = boss.kind === 'king' ? 150 + Math.sin(boss.t * 0.9) * 40 : 150;
  if (boss.phase === 3 && boss.kind !== 'static') {
    boss.x += (player.x - boss.x) * 0.25 * dt;
    boss.y += (homeY - boss.y) * 0.5 * dt;
  } else {
    boss.x += (homeX - boss.x) * 0.8 * dt;
    boss.y += (homeY - boss.y) * 0.8 * dt;
  }

  boss.attackCd -= dt;
  if (boss.attackCd > 0) return true;
  boss.attack += 1;

  const dx = player.x - boss.x;
  const dy = player.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = boss.kind === 'king' ? 230 : 200;

  if (boss.kind === 'vex') {
    if (boss.phase === 1) {
      // Ember spray: a full ring of slow orbs.
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + boss.t;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, radius: 6, t: 0 });
      }
      boss.attackCd = 2.6;
    } else if (boss.phase === 2) {
      // Aimed five-spread, plus two darts called in.
      for (let i = -2; i <= 2; i += 1) {
        const a = Math.atan2(dy, dx) + i * 0.22;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, radius: 6, t: 0 });
      }
      world.summon('dart', 2);
      boss.attackCd = 2.2;
    } else {
      // Charge: VEX dashes at Kessa, then sprays behind it.
      boss.chargeVx = (dx / dist) * 420;
      boss.chargeVy = (dy / dist) * 420;
      boss.x += boss.chargeVx * 0.35;
      boss.y += boss.chargeVy * 0.35;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, radius: 6, t: 0 });
      }
      boss.attackCd = 2.8;
    }
  } else if (boss.kind === 'static') {
    if (boss.phase === 1) {
      // Twin orbs: two aimed bolts at once.
      shots.push(aimedShot(boss, player, speed));
      shots.push({ x: boss.x - 40, y: boss.y + 20, vx: (dx / dist) * speed, vy: (dy / dist) * speed, radius: 6, t: 0 });
      boss.attackCd = 1.7;
    } else if (boss.phase === 2) {
      // Lightning waltz: a fast three-burst, then two wisps.
      for (let i = 0; i < 3; i += 1) {
        const a = Math.atan2(dy, dx) + (i - 1) * 0.3;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * (speed + 60), vy: Math.sin(a) * (speed + 60), radius: 6, t: 0 });
      }
      world.summon('wisp', 2);
      boss.attackCd = 2.0;
    } else {
      // Storm spiral: a rotating fan of orbs.
      for (let i = 0; i < 10; i += 1) {
        const a = boss.t * 2 + (i / 10) * Math.PI * 2;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, radius: 6, t: 0 });
      }
      boss.attackCd = 2.4;
    }
  } else {
    // THE HOLLOW KING: everything, harder.
    if (boss.phase === 1) {
      for (let i = -2; i <= 2; i += 1) {
        const a = Math.atan2(dy, dx) + i * 0.25;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, radius: 7, t: 0 });
      }
      boss.attackCd = 1.9;
    } else if (boss.phase === 2) {
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 + boss.t;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, radius: 6, t: 0 });
      }
      world.summon(pick(rng, ['dart', 'weaver', 'wisp']), 2);
      boss.attackCd = 2.3;
    } else {
      // Enraged: spiral plus aimed burst.
      for (let i = 0; i < 8; i += 1) {
        const a = boss.t * 3 + (i / 8) * Math.PI * 2;
        shots.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, radius: 6, t: 0 });
      }
      shots.push(aimedShot(boss, player, speed + 60));
      boss.attackCd = 1.6;
    }
  }

  // A boss that drifts to the forge line is pushed back up: the forge is Kessa's to lose.
  if (boss.y > FIELD.height - 120) boss.y = FIELD.height - 120;
  if (chance(rng, 0.002)) world.callout(pick(rng, ['THE HOLLOW KING LAUGHS', 'STATIC CRACKLES', 'THE MAW HUNGERS']));
  return true;
}
