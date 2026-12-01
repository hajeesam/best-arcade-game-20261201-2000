# STARFORGE — "Kessa holds the last light."

An original arcade game for **best-arcade-game-20261201-2000** ($100, make.fun).

Kessa, keeper of the last star-forge, swings a star-hammer to smash the Hollow
Swarm before it swallows the forge's light. Seven waves, three named bosses,
chain combos, and forge upgrades — all in vanilla JS canvas, no libraries, no
network requests.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a desktop browser. Keyboard + mouse:

- **WASD / arrows** — move Kessa
- **Mouse** — aim · **Click / Space** — fire
- **P** — pause · **M** — sound · **R** — instant restart
- **1 / 2 / 3** (or click) — pick a forge boon between waves

## The game

- **7 waves** — escalating patterns; bosses at waves 3, 5, 7:
  **VEX, THE HOLLOW MAW** (ring spray, aimed spread, charging dash),
  **SISTER STATIC** (twin orbs, lightning waltz, storm spiral),
  **THE HOLLOW KING** (everything, harder, three phases each).
- **Lives / forge economy** — 3 forge-hearts (max 5); extra life at 25,000 and
  60,000 points. The forge has 5 HP (+1 per wave cleared); if it falls, the run
  ends. Only diving Spark Darts strike the forge.
- **Scoring / combo** — chain x1–x8 (decays after 4s), FEVER at x8 (double
  points for 10s), GRAZE +25 for near misses, BRAVE x2 for close kills.
- **Enemy variety** — Spark Dart (dives), Ember Weaver (holds a line, spits
  orbs), Slag Bulwark (armoured, aimed slugs), Mote Splitter (splits into 2
  motes), Hollow Wisp (blinks, snipes).
- **Progression** — between waves, choose 1 of 3 forge boons from 8: Twin
  Hammer, Wide Arc, Rapid Forge, Ember Rounds, Shield Ring, Magnet Coil,
  Chain Keeper, Swift Boots.
- **Feel** — WebAudio synth SFX (no audio files), screen shake, particles,
  score popups, callouts, instant restart.

## Files

- `main.ts` — hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to the output dir and writes `dossier.json`.
- `game/` — the game itself: `index.html` + `src/` (config, random, input,
  audio, world, enemies, upgrades, render, shots, main).
- `screenshots/` — 4 real renders of the game's own code, staged by playing
  the real sim (seed 7): `cover.png` (wave 3, VEX at half health, chain x6),
  `fever.png` (wave 5, SISTER STATIC, chain x8, FEVER x2), `upgrade.png`
  (wave 2 cleared, three forge boons), `over.png` (game over, final score).
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged.
- `shots.json` — which `?shot=` query stages each screenshot.

## Screenshots

Re-stage them any time with the server running:

```sh
node serve.ts --port 8080
/opt/meta-chromium/chrome --headless --no-sandbox --window-size=1280,720 \
  --screenshot=screenshots/cover.png "http://localhost:8080/?shot=cover&seed=7"
```

`?shot=cover|fever|upgrade|over` plays the real rules forward from a fresh
world with an autopilot, so every frame is what a real game looks like.
