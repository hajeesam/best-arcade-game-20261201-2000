# STARFORGE

![STARFORGE](https://make.fun/badge/best-arcade-game-20261201-2000.svg)

**STARFORGE** is an original arcade arena shooter for the
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
bounty. One pilot, Kessa, defends the last forge of a ruined city against
seven waves of hollow things — ending in three named bosses who each fight
in three phases.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit
http://localhost:8080). No network, no build step, no libraries — vanilla
JavaScript on a 1280×720 canvas, with synthesised WebAudio sound.

- **Move** — WASD or arrow keys
- **Aim + fire** — mouse (hold to fire)
- **P** pause · **M** mute · **R** instant restart

## The game

- **7 waves + 3 bosses** — VEX (wave 3), SISTER STATIC (wave 5), and
  THE HOLLOW KING (wave 7), each with three phases and its own attack
  patterns: aimed spreads, radial rings, and summoned escorts.
- **Lives & forge economy** — 3 hearts (max 5), extra lives at 25,000 and
  60,000 points; the forge has 5 HP, gains 1 per cleared wave, and the run
  ends at 0. Only diving needles strike the forge.
- **Scoring that pays for risk** — kills build a chain to x8; at x8 FEVER
  doubles everything; grazing an enemy bullet pays +25; flying on your
  last heart doubles kills again (BRAVE).
- **5 enemy kinds** — drifting motes, diving needles, weaving wisps,
  armoured bulwarks, and orb-spitting spitters — plus ember, heart, and
  Overdrive-star pickups.
- **8 forge boons** — after each wave, choose 1 of 3: twin coils, heavy
  rounds, swift sails, magnet heart, aegis plating, chain keeper, ember
  hoard, overdrive core.
- **Synth SFX** — every sound is built live in WebAudio; nothing is loaded
  from a file.

## Files

- `game/index.html` — the page; `game/src/boot.js` wires it up
- `game/src/tune.js` — every tuning number in one place
- `game/src/state.js` — the run's state, wave plans, bosses, scoring
- `game/src/sim.js` — the fixed-step simulation (60 Hz)
- `game/src/render.js` — canvas drawing and the HUD
- `game/src/stage.js` — screenshot staging through the real simulation
- `game/src/keys.js`, `game/src/sound.js`, `game/src/rng.js` — input,
  synthesised sound, seeded randomness
- `main.ts` — hand-in program: copies `game/` + `screenshots/` and writes
  `dossier.json` (run with `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — local play-test server
- `screenshots/` — cover, fever, upgrade, and game-over renders

STARFORGE is an original game: its names, art, sounds, and design were made
for this bounty. MIT licensed — see `LICENSE`.
