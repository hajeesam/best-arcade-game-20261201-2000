// STARFORGE — browser entry point.
// Wires the canvas, the input and the sound to the simulation and runs the
// fixed-step loop. With ?scene=cover|fever|upgrade|over in the URL it stages
// that moment instead and freezes it, so a headless screenshot captures the
// exact frame the maker chose.

import { ARENA, TIMING } from './tune.js';
import { attachBrowserInput, makeInput } from './keys.js';
import { makeSound } from './sound.js';
import { newRun, resetRun } from './state.js';
import { step } from './sim.js';
import { draw } from './render.js';
import { stageScene } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const params = new URLSearchParams(location.search);
const sceneName = params.get('scene');
const seed = Number(params.get('seed') || 7);

const run = newRun(seed);
const input = makeInput();
const sound = makeSound();
attachBrowserInput(input, canvas);

let frozen = false;
if (sceneName) {
  try {
    const staged = stageScene(sceneName, seed);
    Object.assign(run, staged);
    frozen = true;
    document.title = `STARFORGE — ${sceneName}`;
  } catch (err) {
    document.title = `STARFORGE — stage failed: ${err.message}`;
    console.error(err);
  }
}

addEventListener('pointerdown', () => sound.unlock(), { once: true });
addEventListener('keydown', () => sound.unlock(), { once: true });

// Exposed for the staging harness and for anyone poking at the game.
window.__starforge = { run, input, stageScene };

// Fixed-step loop: the sim advances in 1/60s slices, the renderer draws
// whatever state the sim has reached. A slow frame never slows the game.
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += elapsed;
    while (acc >= TIMING.step) {
      step(run, input, sound, TIMING.step);
      input.endFrame();
      acc -= TIMING.step;
    }
  }
  draw(ctx, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
