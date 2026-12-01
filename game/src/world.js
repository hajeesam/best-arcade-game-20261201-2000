// STARFORGE — the simulation. One fixed step (1/60s) moves Kessa, the swarm, the
// bosses, the bolts, the chain and the forge. Rendering reads this state only;
// nothing here draws. Screens: title, play, upgrade, over, victory.

import {
  BOSS, BRAVE_RANGE, CHAIN_HOLD, CHAIN_MAX, ENEMY, EXTRA_LIFE_AT, FEVER_SECONDS,
  FIELD, FORGE_HP_MAX, FORGE_HP_START, GRAZE_POINTS, GRAZE_RANGE, LIVES_MAX,
  LIVES_START, PLAYER, STEP, TOTAL_WAVES, WAVES,
} from './config.js';
import { makeBoss, makeEnemy, updateBoss, updateEnemy } from './enemies.js';
import { makeRng, range } from './random.js';
import { applyUpgrade, bulletDamage, chainDecay, fireInterval, moveSpeed, rollChoices, shotAngles } from './upgrades.js';
import { sfx } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

export function makeWorld(seed) {
  const world = {
    seed,
    rng: makeRng(seed),
    screen: SCREEN_TITLE,
    paused: false,
    time: 0,
    score: 0,
    best: 0,
    lives: LIVES_START,
    forgeHp: FORGE_HP_START,
    wave: 0,
    chain: 0,
    chainTimer: 0,
    feverTimer: 0,
    kills: 0,
    grazed: 0,
    shotsFired: 0,
    hits: 0,
    player: { x: FIELD.width / 2, y: FIELD.height - 140, angle: -Math.PI / 2, fireCd: 0, invuln: 0 },
    bullets: [],
    enemyBullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    popups: [],
    callouts: [],
    stars: [],
    ambient: [],
    waveQueue: [],
    spawnTimer: 0,
    boss: null,
    upgrades: {},
    shield: 0,
    upgradeChoices: [],
    overReason: '',
    extraLifeGiven: {},
    muted: false,
  };

  try {
    world.best = Number(localStorage.getItem('starforge.best') || 0) || 0;
  } catch {
    world.best = 0;
  }

  function saveBest() {
    if (world.score > world.best) {
      world.best = world.score;
      try { localStorage.setItem('starforge.best', String(world.best)); } catch { /* best is local only */ }
    }
  }

  /** A burst of sparks at (x, y). */
  function burst(x, y, color, count, speed = 220) {
    for (let i = 0; i < count; i += 1) {
      const a = world.rng() * Math.PI * 2;
      const v = range(world.rng, speed * 0.3, speed);
      world.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: range(world.rng, 0.3, 0.8), maxLife: 0.8,
        color, size: range(world.rng, 2, 5),
      });
    }
    if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
  }

  function popup(x, y, text, color) {
    world.popups.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
    if (world.popups.length > 24) world.popups.shift();
  }

  function callout(text) {
    world.callouts = [{ text, life: 2.2, maxLife: 2.2 }];
  }

  /** Points for a kill: base x chain x brave x fever. */
  function award(base, x, y, brave) {
    let points = base * Math.max(1, world.chain);
    if (brave) points *= 2;
    if (world.feverTimer > 0) points *= 2;
    world.score += points;
    popup(x, y, `+${points.toLocaleString('en-US')}`, brave ? '#ffd166' : '#f4f1e6');
    for (const mark of EXTRA_LIFE_AT) {
      if (world.score >= mark && !world.extraLifeGiven[mark] && world.lives < LIVES_MAX) {
        world.extraLifeGiven[mark] = true;
        world.lives += 1;
        callout('EXTRA LIFE! THE FORGE REMEMBERS');
        sfx.heart();
      }
    }
    return points;
  }

  function dropPickup(x, y, kind) {
    world.pickups.push({ x, y, vx: range(world.rng, -30, 30), vy: 55, kind, t: 0 });
  }

  function killEnemy(enemy, index) {
    const brave = Math.hypot(enemy.x - world.player.x, enemy.y - world.player.y) < BRAVE_RANGE;
    award(enemy.score, enemy.x, enemy.y, brave);
    world.kills += 1;
    world.chain = Math.min(CHAIN_MAX, world.chain + 1);
    world.chainTimer = CHAIN_HOLD;
    if (world.chain === CHAIN_MAX && world.feverTimer <= 0) {
      world.feverTimer = FEVER_SECONDS;
      callout('FEVER! DOUBLE SCORE');
      sfx.fever();
    }
    burst(enemy.x, enemy.y, enemy.color, enemy.boss ? 60 : 16, enemy.boss ? 340 : 220);
    if (enemy.boss) {
      sfx.bossBoom();
      callout(`BOSS DOWN +${enemy.score.toLocaleString('en-US')}`);
      dropPickup(enemy.x - 30, enemy.y, 'heart');
      dropPickup(enemy.x + 30, enemy.y, 'star');
      world.boss = null;
    } else {
      sfx.boom();
    }
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mote = makeEnemy('mote', world.rng);
        mote.x = enemy.x + (i === 0 ? -14 : 14);
        mote.y = enemy.y;
        world.enemies.push(mote);
      }
    }
    const roll = world.rng();
    if (roll < 0.14) dropPickup(enemy.x, enemy.y, 'ember');
    else if (roll < 0.16 && world.lives < LIVES_MAX) dropPickup(enemy.x, enemy.y, 'heart');
    else if (roll < 0.19) dropPickup(enemy.x, enemy.y, 'star');
    world.enemies.splice(index, 1);
  }

  function hurtPlayer() {
    if (world.player.invuln > 0 || world.screen !== SCREEN_PLAY) return;
    if (world.shield > 0) {
      world.shield -= 1;
      world.player.invuln = 1.2;
      callout('SHIELD RING HELD');
      burst(world.player.x, world.player.y, '#a8e6ff', 24, 260);
      sfx.hit();
      return;
    }
    world.lives -= 1;
    world.chain = 0;
    world.chainTimer = 0;
    world.player.invuln = PLAYER.invulnerable;
    burst(world.player.x, world.player.y, '#ff5964', 40, 320);
    sfx.hurt();
    if (world.lives <= 0) gameOver('KESSA FELL');
  }

  function gameOver(reason) {
    world.screen = SCREEN_OVER;
    world.overReason = reason;
    saveBest();
    sfx.over();
  }

  function victory() {
    world.screen = SCREEN_VICTORY;
    world.score += 5000;
    saveBest();
    callout('THE FORGE HOLDS');
    sfx.fever();
  }

  /** A swarm foe that reaches the forge line strikes the forge itself. */
  function forgeHit(enemy) {
    world.forgeHp -= 1;
    burst(enemy.x, FIELD.height - 24, '#ff7b24', 26, 280);
    popup(enemy.x, FIELD.height - 60, 'FORGE -1', '#ff5964');
    sfx.hurt();
    if (world.forgeHp <= 0) gameOver('THE FORGE FELL');
  }

  function summon(kind, count) {
    for (let i = 0; i < count; i += 1) world.enemies.push(makeEnemy(kind, world.rng));
  }

  /** Build the spawn queue for wave `n` (1-based) and open it. */
  function startWave(n) {
    world.wave = n;
    world.waveQueue = [];
    const table = WAVES[n - 1];
    for (const kind of ['dart', 'weaver', 'splitter', 'bulwark', 'wisp']) {
      for (let i = 0; i < (table[kind] || 0); i += 1) world.waveQueue.push(kind);
    }
    // Shuffle the queue so the wave reads as a pattern, not a parade.
    for (let i = world.waveQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(world.rng() * (i + 1));
      [world.waveQueue[i], world.waveQueue[j]] = [world.waveQueue[j], world.waveQueue[i]];
    }
    if (table.boss) {
      world.boss = makeBoss(table.boss, world.rng);
      world.enemies.push(world.boss);
      callout(`${BOSS[table.boss].name} AWAKENS`);
      sfx.boss();
    } else {
      callout(`WAVE ${n} OF ${TOTAL_WAVES}`);
      sfx.wave();
    }
    world.spawnTimer = 0.8;
  }

  function waveClear() {
    const bonus = world.wave * 500;
    world.score += bonus;
    world.forgeHp = Math.min(FORGE_HP_MAX, world.forgeHp + 1);
    popup(FIELD.width / 2, 300, `WAVE BONUS +${bonus}`, '#ffd166');
    if (world.wave >= TOTAL_WAVES) {
      victory();
      return;
    }
    world.upgradeChoices = rollChoices(world.rng, world.upgrades);
    world.screen = SCREEN_UPGRADE;
    sfx.upgrade();
  }

  function chooseUpgrade(index) {
    const choice = world.upgradeChoices[index];
    if (!choice) return;
    applyUpgrade(world, choice.id);
    callout(`${choice.name.toUpperCase()} FORGED`);
    world.upgradeChoices = [];
    startWave(world.wave + 1);
    world.screen = SCREEN_PLAY;
  }

  function fireVolley() {
    const p = world.player;
    const angles = shotAngles(world);
    const base = Math.atan2(world.aimY - p.y, world.aimX - p.x);
    p.angle = base;
    angles.forEach((offset, i) => {
      const a = base + offset;
      const lateral = offset === 0 && i > 0 ? 11 : 0;
      const px = p.x + Math.cos(a) * 20 - Math.sin(a) * lateral;
      const py = p.y + Math.sin(a) * 20 + Math.cos(a) * lateral;
      world.bullets.push({
        x: px, y: py,
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius, t: 0,
        damage: bulletDamage(world),
      });
    });
    world.shotsFired += 1;
    sfx.shoot();
  }

  function updatePlay(dt, input) {
    const p = world.player;
    // Steer.
    p.x += input.moveX * moveSpeed(world) * dt;
    p.y += input.moveY * moveSpeed(world) * dt;
    p.x = Math.max(24, Math.min(FIELD.width - 24, p.x));
    p.y = Math.max(96, Math.min(FIELD.height - 32, p.y));
    p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    // The volley aims where the mouse points: remember it on the state.
    world.aimX = input.aimX;
    world.aimY = input.aimY;
    if (p.invuln > 0) p.invuln -= dt;

    // Fire.
    p.fireCd -= dt;
    if (input.firing && p.fireCd <= 0) {
      fireVolley();
      p.fireCd = fireInterval(world);
    }

    // Spawn the wave, a few at a time.
    if (world.waveQueue.length > 0) {
      world.spawnTimer -= dt;
      const onField = world.enemies.filter((e) => !e.boss).length;
      if (world.spawnTimer <= 0 && onField < 14) {
        world.enemies.push(makeEnemy(world.waveQueue.shift(), world.rng));
        world.spawnTimer = Math.max(0.35, 0.85 - world.wave * 0.06);
      }
    }

    // Bolts.
    for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
      const b = world.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t += dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20 || b.t > 1.4) {
        world.bullets.splice(i, 1);
      }
    }

    // Enemy orbs: drift, graze, hit.
    for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = world.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.t += dt;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < p.radius + b.radius && p.invuln <= 0) {
        world.enemyBullets.splice(i, 1);
        hurtPlayer();
        continue;
      }
      if (!b.grazed && d < GRAZE_RANGE + p.radius + b.radius) {
        b.grazed = true;
        world.grazed += 1;
        const points = GRAZE_POINTS * Math.max(1, world.chain);
        world.score += points;
        popup(p.x, p.y - 26, `GRAZE +${points}`, '#a8e6ff');
      }
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20 || b.t > 9) {
        world.enemyBullets.splice(i, 1);
      }
    }

    // The swarm and the bosses.
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const e = world.enemies[i];
      const alive = e.boss
        ? updateBoss(e, dt, world, world.enemyBullets)
        : updateEnemy(e, dt, world, world.enemyBullets);
      if (!alive) {
        world.enemies.splice(i, 1);
        continue;
      }
      // Contact with Kessa hurts.
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 2 && p.invuln <= 0) {
        e.hp -= 1;
        if (e.hp <= 0) killEnemy(e, i);
        hurtPlayer();
      }
    }

    // Bolts against foes.
    for (let i = world.bullets.length - 1; i >= 0; i -= 1) {
      const b = world.bullets[i];
      let spent = false;
      for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
        const e = world.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          e.hp -= b.damage;
          world.hits += 1;
          burst(b.x, b.y, e.color, 4, 140);
          sfx.hit();
          spent = true;
          if (e.hp <= 0) killEnemy(e, j);
          break;
        }
      }
      if (spent) world.bullets.splice(i, 1);
    }

    // Pickups drift down; the Magnet Coil pulls them in.
    const magnet = (world.upgrades.magnet || 0) > 0;
    for (let i = world.pickups.length - 1; i >= 0; i -= 1) {
      const k = world.pickups[i];
      k.t += dt;
      if (magnet) {
        const d = Math.hypot(p.x - k.x, p.y - k.y);
        if (d < 240 && d > 1) {
          k.x += ((p.x - k.x) / d) * 260 * dt;
          k.y += ((p.y - k.y) / d) * 260 * dt;
        }
      } else {
        k.x += k.vx * dt;
        k.y += k.vy * dt;
      }
      if (Math.hypot(k.x - p.x, k.y - p.y) < p.radius + 16) {
        if (k.kind === 'ember') {
          world.score += 100;
          popup(k.x, k.y, '+100', '#ffd166');
          sfx.pickup();
        } else if (k.kind === 'heart') {
          world.lives = Math.min(LIVES_MAX, world.lives + 1);
          popup(k.x, k.y, '+1 LIFE', '#ff5964');
          sfx.heart();
        } else {
          world.feverTimer = FEVER_SECONDS;
          callout('OVERDRIVE! DOUBLE SCORE');
          sfx.fever();
        }
        world.pickups.splice(i, 1);
        continue;
      }
      if (k.t > 9 || k.y > FIELD.height + 20) world.pickups.splice(i, 1);
    }

    // Chain decay and fever countdown.
    if (world.chain > 0) {
      world.chainTimer -= dt * chainDecay(world);
      if (world.chainTimer <= 0) world.chain = 0;
    }
    if (world.feverTimer > 0) world.feverTimer -= dt;

    // Particles and popups fade.
    for (let i = world.particles.length - 1; i >= 0; i -= 1) {
      const pt = world.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(i, 1);
    }
    for (let i = world.popups.length - 1; i >= 0; i -= 1) {
      const pp = world.popups[i];
      pp.y -= 34 * dt;
      pp.life -= dt;
      if (pp.life <= 0) world.popups.splice(i, 1);
    }
    for (let i = world.callouts.length - 1; i >= 0; i -= 1) {
      world.callouts[i].life -= dt;
      if (world.callouts[i].life <= 0) world.callouts.splice(i, 1);
    }

    // Wave cleared: queue empty, field empty, no boss standing.
    if (world.waveQueue.length === 0 && world.enemies.length === 0 && world.screen === SCREEN_PLAY) {
      waveClear();
    }
  }

  function updateTitle(dt) {
    // A slow ambient drift behind the title: embers rising from the forge.
    world.time += dt;
    for (let i = world.ambient.length - 1; i >= 0; i -= 1) {
      const a = world.ambient[i];
      a.y -= a.vy * dt;
      a.x += Math.sin(world.time * 0.8 + a.seed * 9) * 12 * dt;
      if (a.y < 80) world.ambient.splice(i, 1);
    }
    if (world.ambient.length < 26 && world.rng() < 0.12) {
      world.ambient.push({
        x: range(world.rng, 80, FIELD.width - 80),
        y: FIELD.height - 30,
        vy: range(world.rng, 14, 42),
        seed: world.rng(),
        size: range(world.rng, 1.5, 3.5),
      });
    }
  }

  function reset(seed) {
    world.seed = seed;
    world.rng = makeRng(seed);
    world.screen = SCREEN_TITLE;
    world.paused = false;
    world.time = 0;
    world.score = 0;
    world.lives = LIVES_START;
    world.forgeHp = FORGE_HP_START;
    world.wave = 0;
    world.chain = 0;
    world.chainTimer = 0;
    world.feverTimer = 0;
    world.kills = 0;
    world.grazed = 0;
    world.shotsFired = 0;
    world.hits = 0;
    world.player = { x: FIELD.width / 2, y: FIELD.height - 140, angle: -Math.PI / 2, fireCd: 0, invuln: 0, radius: PLAYER.radius };
    world.bullets = [];
    world.enemyBullets = [];
    world.enemies = [];
    world.pickups = [];
    world.particles = [];
    world.popups = [];
    world.callouts = [];
    world.ambient = [];
    world.waveQueue = [];
    world.boss = null;
    world.upgrades = {};
    world.shield = 0;
    world.upgradeChoices = [];
    world.overReason = '';
    world.extraLifeGiven = {};
    world.stars = [];
    for (let i = 0; i < 110; i += 1) {
      world.stars.push({
        x: world.rng() * FIELD.width,
        y: world.rng() * FIELD.height,
        size: range(world.rng, 0.6, 2.2),
        tw: range(world.rng, 0.4, 2.4),
      });
    }
  }

  function startGame() {
    reset(world.seed);
    world.screen = SCREEN_PLAY;
    startWave(1);
  }

  /** One fixed step. `input` is the frame's read input (ignored off the play screen). */
  function step(dt, input) {
    world.time += dt;
    if (world.screen === SCREEN_PLAY && !world.paused) updatePlay(dt, input);
    else if (world.screen === SCREEN_TITLE) updateTitle(dt);
  }

  // The swarm and the bosses call back into these helpers through the state.
  world.forgeHit = forgeHit;
  world.summon = summon;
  world.callout = callout;

  reset(seed);

  return {
    state: world,
    reset,
    startGame,
    startWave,
    step,
    chooseUpgrade,
    summon,
    callout,
    forgeHit,
    saveBest,
    burst,
    popup,
  };
}
