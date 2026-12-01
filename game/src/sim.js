// STARFORGE — the simulation. One fixed step at a time.
// Pure logic: it reads the run's state and the input, writes the state back,
// and never touches the canvas or the network. The browser calls step()
// sixty times a second; the staging harness calls it as fast as it likes.

import { ARENA, FOES, OVERDRIVE, PILOT, SCORING, TIMING } from './tune.js';
import {
  awardKill,
  endRun,
  offerBoons,
  resetRun,
  spawnBoss,
  spawnFoe,
  startWave,
  takeBoon,
} from './state.js';

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function spark(run, x, y, kind, text) {
  run.sparks.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, life: 0.7, kind, text: text || '' });
}

function dropPickup(run, x, y, kind) {
  run.drops.push({ kind, x, y, vy: kind === 'ember' ? 90 : 70, radius: kind === 'ember' ? 9 : 12, clock: 0 });
}

// A foe dies: score it, scatter embers, maybe drop a heart or a star.
function killFoe(run, foe, sound) {
  const pts = awardKill(run, foe.value);
  spark(run, foe.x, foe.y, 'boom', `+${pts.toLocaleString('en-US')}`);
  if (sound) sound.boom(foe.boss === true);
  run.waveKilled += 1;
  // Embers rain from bigger kills; hearts and stars are rare gifts.
  const embers = foe.boss === true ? 8 : foe.kind === 'bulwark' ? 3 : 1;
  for (let i = 0; i < embers; i++) {
    dropPickup(run, foe.x + (run.rng.next() - 0.5) * 60, foe.y, 'ember');
  }
  const roll = run.rng.next();
  if (foe.boss === true) {
    dropPickup(run, foe.x, foe.y, 'heart');
    dropPickup(run, foe.x + 40, foe.y, 'star');
  } else if (roll < 0.02) dropPickup(run, foe.x, foe.y, 'heart');
  else if (roll < 0.05) dropPickup(run, foe.x, foe.y, 'star');
}

// The pilot takes a hit: a heart goes, the chain breaks, mercy begins.
// Returns false when the run ends.
function hurtPilot(run, sound) {
  if (run.ship.mercy > 0) return true;
  run.lives -= 1;
  run.chain = 0;
  run.fever = 0;
  run.ship.mercy = PILOT.mercySeconds;
  spark(run, run.ship.x, run.ship.y, 'hit', '');
  if (sound) sound.boom(false);
  if (run.lives <= 0) {
    endRun(run, 'KESSA FELL');
    if (sound) sound.gameOver();
    return false;
  }
  run.ticker = `Hull breached — ${run.lives} ${run.lives === 1 ? 'heart' : 'hearts'} left.`;
  return true;
}

// The forge takes a hit from a diving needle.
function hurtForge(run, sound) {
  run.forgeHp -= 1;
  run.chain = 0;
  spark(run, ARENA.width / 2, ARENA.floorY, 'hit', 'FORGE HIT');
  if (sound) sound.boom(false);
  if (run.forgeHp <= 0) {
    endRun(run, 'THE FORGE IS DARK');
    if (sound) sound.gameOver();
    return false;
  }
  run.ticker = `The forge burns — ${run.forgeHp} HP left.`;
  return true;
}

// One volley from the ship toward the aim point.
function fireVolley(run, sound) {
  const ship = run.ship;
  const bolts = 1 + (run.twinBolts || 0) + (ship.overdrive > 0 ? OVERDRIVE.spreadBolts : 0);
  const dx = run.aimX - ship.x;
  const dy = run.aimY - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  const base = Math.atan2(dy, dx);
  const damage = 1 + (run.boonLevels.heavy || 0);
  for (let i = 0; i < bolts; i++) {
    const off = (i - (bolts - 1) / 2) * 0.09;
    const a = base + off;
    run.bolts.push({
      x: ship.x + Math.cos(a) * 18,
      y: ship.y + Math.sin(a) * 18,
      vx: Math.cos(a) * PILOT.bulletSpeed,
      vy: Math.sin(a) * PILOT.bulletSpeed,
      damage,
      radius: 4,
    });
  }
  run.shotsFired += bolts;
  if (sound) sound.shoot();
}

// --- enemy behaviour -------------------------------------------------------

function steerFoe(run, foe, dt) {
  foe.clock += dt;
  const sway = Math.sin(foe.clock * 2 + foe.seed) * 30;
  if (foe.boss === true) {
    steerBoss(run, foe, dt);
    return;
  }
  switch (foe.kind) {
    case 'mote':
      foe.x += sway * dt;
      foe.y += foe.vy * dt;
      break;
    case 'wisp':
      foe.x += Math.sin(foe.clock * 3.2 + foe.seed) * 90 * dt;
      foe.y += foe.vy * dt;
      break;
    case 'bulwark':
      foe.y += foe.vy * dt;
      if (foe.y > 150) foe.y = 150 + Math.sin(foe.clock * 0.8 + foe.seed) * 12;
      foe.fireClock -= dt;
      if (foe.fireClock <= 0 && foe.y > 0) {
        foe.fireClock = 2.6;
        aimedOrb(run, foe, 230, 0.12);
      }
      break;
    case 'spitter':
      foe.x += sway * dt;
      foe.y += foe.vy * dt;
      foe.fireClock -= dt;
      if (foe.fireClock <= 0 && foe.y > 0 && foe.y < 420) {
        foe.fireClock = 2.1;
        aimedOrb(run, foe, 260, 0.08);
        aimedOrb(run, foe, 260, -0.08);
      }
      break;
    case 'needle': {
      // Needles cross the sky, then pick a moment to dive at the forge.
      if (!foe.diving && foe.clock > 1.1 && run.rng.chance(dt * 0.9)) {
        foe.diving = true;
        foe.vy = FOES.needle.speed * 2.4;
        foe.vx = (run.ship.x - foe.x) * 0.4;
      }
      foe.x += foe.vx * dt;
      foe.y += foe.vy * dt;
      break;
    }
    default:
      foe.y += foe.vy * dt;
  }
}

// An aimed enemy orb: from foe toward the ship, with a small spread.
function aimedOrb(run, foe, speed, spread) {
  const dx = run.ship.x - foe.x;
  const dy = run.ship.y - foe.y;
  const len = Math.hypot(dx, dy) || 1;
  const a = Math.atan2(dy, dx) + (spread || 0);
  run.orbs.push({
    x: foe.x,
    y: foe.y + foe.radius,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius: 6,
    grazed: false,
  });
}

// A radial burst of orbs from a point.
function ringOrbs(run, x, y, count, speed, offset = 0) {
  for (let i = 0; i < count; i++) {
    const a = offset + (i / count) * Math.PI * 2;
    run.orbs.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, radius: 6, grazed: false });
  }
}

// Boss steering: three phases, each with its own temper. The boss drifts
// into the arena, then hovers in a slow arc while its attack clock runs.
function steerBoss(run, boss, dt) {
  if (boss.entering) {
    boss.y += boss.vy * dt;
    if (boss.y >= 150) {
      boss.entering = false;
      boss.y = 150;
    }
    return;
  }
  const frac = boss.hp / boss.maxHp;
  const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  if (phase !== boss.phase) {
    boss.phase = phase;
    boss.attackClock = 0.4;
    run.callouts.push({ text: `${boss.name} — PHASE ${phase}`, sub: phase === 3 ? 'no mercy left' : 'the pattern breaks', left: 1.6 });
    if (run.sound) run.sound.alarm();
  }
  const speed = 60 + phase * 26;
  boss.x += Math.cos(boss.clock * 0.7 + boss.seed) * speed * dt;
  boss.x = Math.max(90, Math.min(ARENA.width - 90, boss.x));
  boss.y = 150 + Math.sin(boss.clock * 1.1 + boss.seed) * 34;
  boss.attackClock -= dt;
  if (boss.attackClock > 0) return;
  // Attack pattern by boss and phase.
  const gap = boss.kind === 'vex' ? 2.4 : boss.kind === 'static' ? 2.0 : 1.7;
  boss.attackClock = Math.max(0.9, gap - phase * 0.35);
  if (boss.kind === 'vex') {
    if (phase === 1) {
      aimedOrb(run, boss, 300, 0);
      aimedOrb(run, boss, 300, 0.18);
      aimedOrb(run, boss, 300, -0.18);
    } else if (phase === 2) {
      ringOrbs(run, boss.x, boss.y, 10, 210, boss.clock);
    } else {
      ringOrbs(run, boss.x, boss.y, 14, 250, boss.clock);
      spawnFoe(run, 'needle', boss.x + 120);
    }
  } else if (boss.kind === 'static') {
    if (phase === 1) {
      ringOrbs(run, boss.x, boss.y, 8, 190, 0);
    } else if (phase === 2) {
      for (let i = -2; i <= 2; i++) aimedOrb(run, boss, 320, i * 0.14);
      spawnFoe(run, 'wisp', boss.x - 100);
    } else {
      ringOrbs(run, boss.x, boss.y, 12, 240, boss.clock * 0.5);
      aimedOrb(run, boss, 380, 0);
    }
  } else {
    if (phase === 1) {
      for (let i = -3; i <= 3; i++) aimedOrb(run, boss, 300, i * 0.11);
    } else if (phase === 2) {
      ringOrbs(run, boss.x, boss.y, 16, 220, boss.clock);
      spawnFoe(run, 'bulwark', boss.x + 140);
    } else {
      ringOrbs(run, boss.x, boss.y, 18, 260, boss.clock);
      ringOrbs(run, boss.x, boss.y, 8, 150, boss.clock + 0.4);
    }
  }
}

// --- the step ---------------------------------------------------------------

export function step(run, input, sound, dt = TIMING.step) {
  run.sound = sound;
  // Title screen: any fire starts the run.
  if (run.phase === 'title') {
    if (input.firing || input.tap('Enter') || input.tap('Space')) {
      resetRun(run);
    }
    return;
  }
  // Game over: R restarts instantly, Enter too.
  if (run.phase === 'over') {
    if (input.tap('KeyR') || input.tap('Enter')) resetRun(run);
    return;
  }
  // Between waves: pick a boon with 1/2/3, a click, or Enter for the first.
  if (run.phase === 'boon') {
    if (input.tap('Digit1')) pickBoon(run, 0);
    else if (input.tap('Digit2')) pickBoon(run, 1);
    else if (input.tap('Digit3')) pickBoon(run, 2);
    else if (input.clicked) pickBoonAt(run, input.mouseX, input.mouseY);
    else if (input.tap('Enter')) pickBoon(run, 0);
    return;
  }
  if (run.phase !== 'play') return;

  // Pause and mute are live everywhere in play.
  if (input.tap('KeyP')) {
    run.paused = !run.paused;
    return;
  }
  if (input.tap('KeyM') && sound) sound.toggleMute();
  if (run.paused) return;
  if (input.tap('KeyR')) {
    resetRun(run);
    return;
  }

  run.time += dt;
  run.waveClock += dt;
  const ship = run.ship;

  // Aim is stored on the state before anything fires.
  run.aimX = input.aimX;
  run.aimY = input.aimY;

  // --- ship movement ---
  const steer = input.steer();
  const speed = PILOT.speed * (1 + 0.18 * (run.boonLevels.sails || 0));
  ship.vx = steer.x * speed;
  ship.vy = steer.y * speed;
  ship.x = Math.max(24, Math.min(ARENA.width - 24, ship.x + ship.vx * dt));
  ship.y = Math.max(ARENA.ceilingY, Math.min(ARENA.floorY - 30, ship.y + ship.vy * dt));
  if (ship.mercy > 0) ship.mercy -= dt;
  if (ship.overdrive > 0) ship.overdrive -= dt;

  // --- firing ---
  ship.fireClock -= dt;
  const interval = PILOT.fireInterval * (ship.overdrive > 0 ? OVERDRIVE.fireScale : 1);
  if (input.firing && ship.fireClock <= 0) {
    ship.fireClock = interval;
    fireVolley(run, sound);
  }

  // --- spawn queue ---
  while (run.queue.length > 0 && run.queue[0].at <= run.waveClock) {
    const s = run.queue.shift();
    if (s.kind === 'boss') spawnBoss(run, s.boss);
    else spawnFoe(run, s.kind, s.x);
  }

  // --- foes ---
  for (let i = run.foes.length - 1; i >= 0; i--) {
    const foe = run.foes[i];
    steerFoe(run, foe, dt);
    // Off the floor: a diving needle strikes the forge; the rest burn up.
    if (foe.y > ARENA.floorY + 30) {
      if (foe.diving) {
        if (!hurtForge(run, sound)) return;
      } else {
        spark(run, foe.x, ARENA.floorY, 'fizzle', '');
      }
      run.foes.splice(i, 1);
      if (run.boss === foe) run.boss = null;
      continue;
    }
    if (foe.x < -60 || foe.x > ARENA.width + 60) {
      run.foes.splice(i, 1);
      if (run.boss === foe) run.boss = null;
    }
  }

  // --- player bolts ---
  for (let i = run.bolts.length - 1; i >= 0; i--) {
    const b = run.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
      run.bolts.splice(i, 1);
      continue;
    }
    let consumed = false;
    for (let j = run.foes.length - 1; j >= 0; j--) {
      const foe = run.foes[j];
      const rr = (b.radius + foe.radius) * (b.radius + foe.radius);
      if (dist2(b.x, b.y, foe.x, foe.y) < rr) {
        foe.hp -= b.damage;
        spark(run, b.x, b.y, 'hit', '');
        if (sound) sound.hit();
        run.bolts.splice(i, 1);
        consumed = true;
        if (foe.hp <= 0) {
          const wasBoss = foe.boss === true;
          killFoe(run, foe, sound);
          run.foes.splice(j, 1);
          if (wasBoss) {
            run.boss = null;
            if (run.wave === 7) {
              endRun(run, 'THE FORGE ENDURES');
              return;
            }
          }
        }
        break;
      }
    }
    if (consumed) continue;
  }

  // --- enemy orbs: graze, then hit ---
  const grazeR = PILOT.radius + PILOT.grazeBand;
  for (let i = run.orbs.length - 1; i >= 0; i--) {
    const o = run.orbs[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (o.x < -20 || o.x > ARENA.width + 20 || o.y < -20 || o.y > ARENA.height + 20) {
      run.orbs.splice(i, 1);
      continue;
    }
    const d2 = dist2(o.x, o.y, ship.x, ship.y);
    const hitR = o.radius + ship.radius;
    if (d2 < hitR * hitR) {
      run.orbs.splice(i, 1);
      if (!hurtPilot(run, sound)) return;
      continue;
    }
    if (!o.grazed && d2 < grazeR * grazeR) {
      o.grazed = true;
      run.grazes += 1;
      run.score += SCORING.grazePoints;
      spark(run, ship.x, ship.y - 20, 'graze', `GRAZE +${SCORING.grazePoints}`);
      if (sound) sound.graze();
    }
  }

  // --- foe contact with the ship ---
  for (let i = run.foes.length - 1; i >= 0; i--) {
    const foe = run.foes[i];
    const rr = (foe.radius + ship.radius) * (foe.radius + ship.radius);
    if (dist2(foe.x, foe.y, ship.x, ship.y) < rr) {
      if (foe.boss === true) {
        if (!hurtPilot(run, sound)) return;
      } else {
        // A ram kills the foe and wounds the pilot — both pay.
        killFoe(run, foe, sound);
        run.foes.splice(i, 1);
        if (!hurtPilot(run, sound)) return;
      }
    }
  }

  // --- pickups drift down; magnet boon pulls embers in ---
  const magnet = (run.boonLevels.magnet || 0) > 0;
  for (let i = run.drops.length - 1; i >= 0; i--) {
    const d = run.drops[i];
    d.clock += dt;
    if (magnet && d.kind === 'ember') {
      const dx = ship.x - d.x;
      const dy = ship.y - d.y;
      const len = Math.hypot(dx, dy) || 1;
      if (len < 260) {
        d.x += (dx / len) * 320 * dt;
        d.y += (dy / len) * 320 * dt;
      }
    } else {
      d.y += d.vy * dt;
    }
    if (d.y > ARENA.floorY + 20) {
      run.drops.splice(i, 1);
      continue;
    }
    const rr = (d.radius + ship.radius) * (d.radius + ship.radius);
    if (dist2(d.x, d.y, ship.x, ship.y) < rr) {
      run.drops.splice(i, 1);
      if (d.kind === 'ember') {
        const bonus = SCORING.emberPoints + 50 * (run.boonLevels.hoard || 0);
        run.score += bonus;
        spark(run, d.x, d.y, 'ember', `+${bonus}`);
      } else if (d.kind === 'heart') {
        if (run.lives < run.maxLives) run.lives += 1;
        spark(run, d.x, d.y, 'heart', '+1 HEART');
        if (sound) sound.heart();
      } else if (d.kind === 'star') {
        ship.overdrive = OVERDRIVE.seconds * (run.boonLevels.core ? 2 : 1);
        spark(run, d.x, d.y, 'star', 'OVERDRIVE!');
        if (sound) sound.fever();
      }
      if (d.kind === 'ember' && sound) sound.pickup();
    }
  }

  // --- chain decay and FEVER clock ---
  if (run.chain > 0) {
    run.chainClock += dt;
    const idle = SCORING.chainIdleSeconds * (run.boonLevels.keeper ? 2 : 1);
    if (run.chainClock > idle) {
      run.chain = 0;
      run.chainClock = 0;
    }
  }
  if (run.fever > 0) {
    run.fever -= dt;
    if (run.fever <= 0) {
      run.fever = 0;
      run.chain = 0;
      run.ticker = 'FEVER spent — build the chain again.';
    }
  }

  // --- particles and callouts fade ---
  for (let i = run.sparks.length - 1; i >= 0; i--) {
    const s = run.sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) run.sparks.splice(i, 1);
  }
  for (let i = run.callouts.length - 1; i >= 0; i--) {
    run.callouts[i].left -= dt;
    if (run.callouts[i].left <= 0) run.callouts.splice(i, 1);
  }

  // --- wave clear: queue spent, sky empty, boss gone ---
  if (run.queue.length === 0 && run.foes.length === 0 && !run.boss) {
    if (run.wave >= 7) {
      endRun(run, 'THE FORGE ENDURES');
      return;
    }
    const bonus = 500 * run.wave + run.forgeHp * 100;
    run.score += bonus;
    run.ticker = `WAVE ${run.wave} CLEAR — bonus +${bonus.toLocaleString('en-US')}.`;
    if (sound) sound.waveClear();
    offerBoons(run);
  }
}

function pickBoon(run, index) {
  const boon = run.boonOffer[index];
  if (!boon) return;
  takeBoon(run, boon.key);
}

// Click a boon card: cards are laid out by the renderer; the stage module
// shares the same layout numbers, so a click lands where the card is drawn.
export function boonCardRect(index) {
  const w = 300;
  const h = 190;
  const gap = 36;
  const total = 3 * w + 2 * gap;
  const x0 = (ARENA.width - total) / 2;
  return { x: x0 + index * (w + gap), y: 300, w, h };
}

function pickBoonAt(run, mx, my) {
  for (let i = 0; i < 3; i++) {
    const r = boonCardRect(i);
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
      pickBoon(run, i);
      return;
    }
  }
}
