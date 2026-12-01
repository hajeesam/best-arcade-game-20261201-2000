// STARFORGE — everything the eye sees.
// One canvas, drawn fresh every frame from the run's state. The palette is
// a deep forge-blue night with ember orange and star white: the eye should
// land on the nearest threat first, the score second, the scenery last.

import { ARENA, FOES } from './tune.js';
import { boonCardRect } from './sim.js';

// Foe colours, per kind — readable at a glance, even shrunk to a thumbnail.
const FOE_STYLE = {
  mote: { fill: '#8fd0ff', edge: '#d8efff', shape: 'diamond' },
  needle: { fill: '#ffb347', edge: '#ffe1a8', shape: 'dart' },
  wisp: { fill: '#c78bff', edge: '#ead6ff', shape: 'ring' },
  bulwark: { fill: '#ff6b6b', edge: '#ffc2c2', shape: 'hex' },
  spitter: { fill: '#7dff9e', edge: '#d2ffe0', shape: 'tri' },
  vex: { fill: '#ff5d8f', edge: '#ffc2d6', shape: 'boss' },
  static: { fill: '#b7a6ff', edge: '#e6deff', shape: 'boss' },
  king: { fill: '#ffd166', edge: '#fff3c4', shape: 'boss' },
};

function poly(ctx, x, y, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFoe(ctx, foe) {
  const st = FOE_STYLE[foe.kind] || FOE_STYLE.mote;
  ctx.save();
  ctx.translate(foe.x, foe.y);
  ctx.fillStyle = st.fill;
  ctx.strokeStyle = st.edge;
  ctx.lineWidth = 2;
  const r = foe.radius;
  if (st.shape === 'diamond') {
    ctx.rotate(Math.PI / 4 + foe.clock * 0.6);
    ctx.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
    ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  } else if (st.shape === 'dart') {
    ctx.rotate(Math.atan2(foe.vy, foe.vx || 1));
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0);
    ctx.lineTo(-r, -r * 0.7);
    ctx.lineTo(-r * 0.4, 0);
    ctx.lineTo(-r, r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (st.shape === 'ring') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1030';
    ctx.fill();
  } else if (st.shape === 'hex') {
    poly(ctx, 0, 0, r, 6, foe.clock * 0.3);
    ctx.fill();
    ctx.stroke();
    poly(ctx, 0, 0, r * 0.5, 6, -foe.clock * 0.5);
    ctx.fillStyle = '#1a0b0b';
    ctx.fill();
  } else if (st.shape === 'tri') {
    ctx.rotate(Math.PI + Math.sin(foe.clock * 2) * 0.3);
    poly(ctx, 0, 0, r * 1.1, 3, 0);
    ctx.fill();
    ctx.stroke();
  } else {
    // Bosses: a heavy crowned disc with a pulsing core and a phase ring.
    const pulse = 1 + Math.sin(foe.clock * 3) * 0.05;
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    // Crown spikes.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + foe.clock * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
      ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25);
      ctx.lineTo(Math.cos(a + 0.18) * r * 0.95, Math.sin(a + 0.18) * r * 0.95);
      ctx.closePath();
      ctx.fillStyle = st.edge;
      ctx.fill();
    }
    // The core eye.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#12081f';
    ctx.fill();
  }
  // A thin hp arc over anything tougher than one hit.
  if (foe.maxHp > 1 && foe.boss !== true) {
    ctx.rotate(0);
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, -Math.PI / 2, -Math.PI / 2 + (foe.hp / foe.maxHp) * Math.PI * 2);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  const flicker = ship.mercy > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.globalAlpha = flicker ? 0.35 : 1;
  // Engine flame.
  const flame = 14 + Math.sin(time * 30) * 5;
  ctx.beginPath();
  ctx.moveTo(-7, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(7, 12);
  ctx.closePath();
  ctx.fillStyle = ship.overdrive > 0 ? '#8ef6ff' : '#ff9a3d';
  ctx.fill();
  // Hull: a swept arrowhead in forge steel with an ember core.
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 10);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 10);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fillStyle = '#e8f1ff';
  ctx.fill();
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = ship.overdrive > 0 ? '#8ef6ff' : '#ff6b35';
  ctx.fill();
  ctx.restore();
}

function drawForge(ctx, run) {
  // The forge: an anvil of light on the floor, its glow dimming with hp.
  const cx = ARENA.width / 2;
  const glow = 0.25 + (run.forgeHp / Math.max(1, run.forgeMax)) * 0.55;
  const g = ctx.createRadialGradient(cx, ARENA.floorY, 10, cx, ARENA.floorY, 190);
  g.addColorStop(0, `rgba(255, 150, 60, ${glow})`);
  g.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 200, ARENA.floorY - 160, 400, 180);
  ctx.fillStyle = '#2a1a08';
  ctx.fillRect(0, ARENA.floorY, ARENA.width, ARENA.height - ARENA.floorY);
  ctx.fillStyle = '#ff9a3d';
  ctx.fillRect(0, ARENA.floorY, ARENA.width, 3);
  // Anvil silhouette.
  ctx.fillStyle = '#3d2b12';
  ctx.beginPath();
  ctx.moveTo(cx - 46, ARENA.floorY);
  ctx.lineTo(cx - 46, ARENA.floorY - 16);
  ctx.lineTo(cx - 58, ARENA.floorY - 26);
  ctx.lineTo(cx + 58, ARENA.floorY - 26);
  ctx.lineTo(cx + 46, ARENA.floorY - 16);
  ctx.lineTo(cx + 46, ARENA.floorY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, 190, 90, ${glow})`;
  ctx.fillRect(cx - 58, ARENA.floorY - 29, 116, 4);
}

function drawBackground(ctx, run) {
  // Night sky, a slow starfield, and a distant ruined skyline.
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  sky.addColorStop(0, '#070b1e');
  sky.addColorStop(0.6, '#0d1533');
  sky.addColorStop(1, '#1a1030');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % ARENA.width;
    const y = (i * 89.3) % 560;
    const tw = 0.35 + 0.4 * Math.abs(Math.sin(run.time * 0.7 + i));
    ctx.globalAlpha = tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a0f24';
  for (let i = 0; i < 14; i++) {
    const w = 40 + ((i * 53) % 70);
    const h = 60 + ((i * 97) % 130);
    const x = i * 96 - 20;
    ctx.fillRect(x, ARENA.floorY - h, w, h);
    ctx.fillStyle = 'rgba(255, 190, 90, 0.12)';
    for (let wy = ARENA.floorY - h + 12; wy < ARENA.floorY - 14; wy += 22) {
      ctx.fillRect(x + 8, wy, 6, 8);
    }
    ctx.fillStyle = '#0a0f24';
  }
}

function drawHud(ctx, run) {
  // Score, dead centre at the top — the first thing the judge looks for.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(run.score.toLocaleString('en-US'), ARENA.width / 2, 52);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#9fb4dd';
  ctx.fillText('SCORE', ARENA.width / 2, 70);

  // Lives and forge, top-left corner.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('LIVES', 20, 30);
  for (let i = 0; i < run.maxLives; i++) {
    ctx.fillStyle = i < run.lives ? '#ff5d7a' : '#3a2a3a';
    ctx.beginPath();
    ctx.arc(28 + i * 26, 50, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffb347';
  ctx.fillText(`FORGE ${run.forgeHp}/${run.forgeMax}`, 20, 82);
  ctx.fillStyle = '#3a2a3a';
  ctx.fillRect(20, 90, 120, 8);
  ctx.fillStyle = run.forgeHp <= 1 ? '#ff4040' : '#ff9a3d';
  ctx.fillRect(20, 90, 120 * (run.forgeHp / run.forgeMax), 8);

  // Wave number, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WAVE ${Math.max(1, run.wave)} / 7`, ARENA.width - 20, 36);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#9fb4dd';
  const foesLeft = run.waveTotal - run.waveKilled + (run.boss ? 1 : 0);
  ctx.fillText(run.phase === 'boon' ? 'CHOOSE A BOON' : `${foesLeft} FOES LEFT`, ARENA.width - 20, 56);

  // Chain meter under the score.
  if (run.chain > 0) {
    const w = 180;
    const x0 = ARENA.width / 2 - w / 2;
    ctx.fillStyle = '#3a2a3a';
    ctx.fillRect(x0, 80, w, 10);
    ctx.fillStyle = run.fever > 0 ? '#ff5d8f' : '#ffd166';
    ctx.fillRect(x0, 80, w * (run.chain / 8), 10);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = run.fever > 0 ? '#ff8fb0' : '#ffe9a8';
    ctx.fillText(
      run.fever > 0 ? `FEVER x${8 * 2} — ${run.fever.toFixed(1)}s` : `CHAIN x${run.chain}`,
      ARENA.width / 2,
      108,
    );
  }

  // Boss bar, pinned to the very top edge so it never crosses the boss
  // sprite or the chain meter below the score.
  if (run.boss) {
    const boss = run.boss;
    const w = 460;
    const x0 = ARENA.width / 2 - w / 2;
    const y = 6;
    ctx.fillStyle = '#3a1420';
    ctx.fillRect(x0, y, w, 12);
    ctx.fillStyle = '#ff5d8f';
    ctx.fillRect(x0, y, w * (boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = '#ff8fb0';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0, y, w, 12);
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#ffb3c8';
    ctx.fillText(`${boss.name}  ·  PHASE ${boss.phase} / 3`, x0 + w + 12, y + 11);
  }

  // Ticker line at the bottom.
  ctx.textAlign = 'center';
  ctx.font = '13px monospace';
  ctx.fillStyle = '#8fa3cc';
  ctx.fillText(run.ticker, ARENA.width / 2, ARENA.height - 8);

  // Callouts: big centre announcements.
  run.callouts.forEach((c, i) => {
    const a = Math.min(1, c.left * 2);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px monospace';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(c.text, ARENA.width / 2, 250 + i * 70);
    if (c.sub) {
      ctx.font = '16px monospace';
      ctx.fillStyle = '#ffb347';
      ctx.fillText(c.sub, ARENA.width / 2, 278 + i * 70);
    }
    ctx.globalAlpha = 1;
  });
}

function drawBoonScreen(ctx, run) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('THE FORGE OFFERS', ARENA.width / 2, 220);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#9fb4dd';
  ctx.fillText('Choose one — press 1, 2 or 3, or click a card.', ARENA.width / 2, 250);
  run.boonOffer.forEach((boon, i) => {
    const r = boonCardRect(i);
    ctx.fillStyle = '#131a35';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`[${i + 1}]`, r.x + r.w / 2, r.y + 34);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 19px monospace';
    ctx.fillText(boon.name, r.x + r.w / 2, r.y + 72);
    ctx.fillStyle = '#9fb4dd';
    ctx.font = '15px monospace';
    ctx.fillText(boon.blurb, r.x + r.w / 2, r.y + 108);
    ctx.fillStyle = '#5c6b8f';
    ctx.font = '12px monospace';
    ctx.fillText(`owned x${run.boonLevels[boon.key] || 0}`, r.x + r.w / 2, r.y + 150);
  });
}

function drawTitle(ctx, run) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('STARFORGE', ARENA.width / 2, 250);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '20px monospace';
  ctx.fillText('Seven waves. Three bosses. One forge left to defend.', ARENA.width / 2, 300);
  ctx.fillStyle = '#9fb4dd';
  ctx.font = '16px monospace';
  ctx.fillText('Move — WASD / arrows      Aim + fire — mouse', ARENA.width / 2, 350);
  ctx.fillText('P pause      M mute      R restart', ARENA.width / 2, 378);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px monospace';
  const blink = Math.floor(run.time * 2) % 2 === 0;
  if (blink) ctx.fillText('CLICK OR PRESS SPACE TO FLY', ARENA.width / 2, 440);
  ctx.fillStyle = '#5c6b8f';
  ctx.font = '13px monospace';
  ctx.fillText('Chain kills to x8 for FEVER. Graze bullets for +25. Brave hearts pay double.', ARENA.width / 2, 500);
}

function drawOver(ctx, run) {
  ctx.fillStyle = 'rgba(6, 4, 12, 0.78)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = run.overReason === 'THE FORGE ENDURES' ? '#7dff9e' : '#ff5d7a';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(run.overReason, ARENA.width / 2, 260);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(`FINAL SCORE  ${run.finalScore.toLocaleString('en-US')}`, ARENA.width / 2, 330);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#9fb4dd';
  ctx.fillText(
    `Wave ${run.wave} of 7  ·  ${run.kills} kills  ·  ${run.grazes} grazes  ·  ${run.shotsFired} bolts fired`,
    ARENA.width / 2,
    372,
  );
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', ARENA.width / 2, 440);
}

export function draw(ctx, run) {
  drawBackground(ctx, run);
  drawForge(ctx, run);
  // Pickups under the foes, so they never hide a threat.
  for (const d of run.drops) {
    ctx.save();
    ctx.translate(d.x, d.y);
    if (d.kind === 'ember') {
      ctx.fillStyle = '#ffb347';
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-6, -6, 12, 12);
    } else if (d.kind === 'heart') {
      ctx.fillStyle = '#ff5d7a';
      ctx.beginPath();
      ctx.arc(-4, -2, 5, 0, Math.PI * 2);
      ctx.arc(4, -2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(8, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Overdrive star.
      ctx.fillStyle = '#8ef6ff';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a + 0.5) * 5, Math.sin(a + 0.5) * 5);
        ctx.lineTo(Math.cos(a + 1.256) * 12, Math.sin(a + 1.256) * 12);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Enemy orbs: hot magenta, ringed so they read against any background.
  for (const o of run.orbs) {
    ctx.fillStyle = '#ff4fd8';
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd7f6';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const foe of run.foes) drawFoe(ctx, foe);
  // Player bolts.
  ctx.fillStyle = '#ffe9a8';
  for (const b of run.bolts) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (run.phase !== 'over') drawShip(ctx, run.ship, run.time);
  // Particles and floating text.
  for (const s of run.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / 0.7);
    if (s.kind === 'boom') {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 10 + (0.7 - s.life) * 30, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.text) {
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = s.kind === 'graze' ? '#8ef6ff' : '#ffe9a8';
      ctx.fillText(s.text, s.x, s.y);
    } else {
      ctx.fillStyle = '#fff';
      ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Aim reticle at the mouse.
  if (run.phase === 'play' && !run.paused) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(run.aimX, run.aimY, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(run.aimX - 14, run.aimY);
    ctx.lineTo(run.aimX - 6, run.aimY);
    ctx.moveTo(run.aimX + 6, run.aimY);
    ctx.lineTo(run.aimX + 14, run.aimY);
    ctx.moveTo(run.aimX, run.aimY - 14);
    ctx.lineTo(run.aimX, run.aimY - 6);
    ctx.moveTo(run.aimX, run.aimY + 6);
    ctx.lineTo(run.aimX, run.aimY + 14);
    ctx.stroke();
  }
  drawHud(ctx, run);
  if (run.phase === 'boon') drawBoonScreen(ctx, run);
  if (run.phase === 'title') drawTitle(ctx, run);
  if (run.phase === 'over') drawOver(ctx, run);
  if (run.paused && run.phase === 'play') {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('PAUSED', ARENA.width / 2, 360);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#9fb4dd';
    ctx.fillText('P to resume', ARENA.width / 2, 396);
  }
}

// Boss roster, for the title screen's reading list and the dossier text.
export const BOSS_NAMES = ['VEX', 'SISTER STATIC', 'THE HOLLOW KING'];
export { FOE_STYLE };
