// STARFORGE — boot and the frame loop. A normal visit plays the game; a visit
// with ?shot=cover|fever|upgrade|over&seed=N stages one screenshot scene from the
// real sim and freezes it, so the frame a screenshot takes is a real game moment.

import { FIELD, STEP } from './config.js';
import { makeInput } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { makeWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE, SCREEN_VICTORY } from './world.js';
import { setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');
const world = makeWorld(seed);
const input = makeInput(canvas);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const w = Math.floor(FIELD.width * scale);
  const h = Math.floor(FIELD.height * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.marginLeft = `${Math.floor((window.innerWidth - w) / 2)}px`;
  canvas.style.marginTop = `${Math.floor((window.innerHeight - h) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let frozen = false;
let muted = false;
if (shot) {
  stageShot(shot, world);
  frozen = true;
  document.title = `STARFORGE — shot ${shot}`;
}

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += dt;
    while (acc >= STEP) {
      stepOnce();
      acc -= STEP;
    }
  }
  draw(ctx, world.state);
  requestAnimationFrame(frame);
}

function stepOnce() {
  const w = world.state;
  // Global keys, on any screen.
  if (input.takePressed('m')) {
    muted = !muted;
    setMuted(muted);
  }
  if (input.takePressed('r') && (w.screen === SCREEN_OVER || w.screen === SCREEN_VICTORY || w.screen === SCREEN_PLAY)) {
    world.startGame();
    input.clearPressed();
    return;
  }
  if (input.takePressed('p') && w.screen === SCREEN_PLAY) {
    w.paused = !w.paused;
    input.clearPressed();
  }
  if (w.screen === SCREEN_TITLE) {
    if (input.takePressed(' ') || input.takePressed('click') || input.takePressed('enter')) {
      world.startGame();
      input.clearPressed();
    }
    world.step(STEP, input.read());
    return;
  }
  if (w.screen === SCREEN_UPGRADE) {
    if (input.takePressed('1')) world.chooseUpgrade(0);
    else if (input.takePressed('2')) world.chooseUpgrade(1);
    else if (input.takePressed('3')) world.chooseUpgrade(2);
    else if (input.takePressed('click')) {
      const x = input.mouseX;
      const y = input.mouseY;
      if (y >= 280 && y <= 470) {
        const i = Math.floor((x - (FIELD.width / 2 - 420)) / 290);
        if (i >= 0 && i < 3) world.chooseUpgrade(i);
      }
    }
    input.clearPressed();
    return;
  }
  if (w.screen === SCREEN_PLAY && !w.paused) {
    world.step(STEP, input.read());
  }
  input.clearPressed();
}

requestAnimationFrame(frame);
