# Tumbleworks — a physics sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Tidaksukasatir/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=bounty)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Tidaksukasatir/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=bounty)

Build it up. Knock it down. **Tumbleworks** is a 2D physics sandbox that runs in a
desktop browser from its own files — no build step, no network, no library.

## Play

- **Pick a tool, drop parts**: bouncy balls, wooden boxes, planks, heavy steel
  wheels. Hold the mouse to pour balls.
- **Grab** parts and drag them around; **Erase** the ones you don't want.
- **Bomb** a part of your build — it detonates on its first hard impact and
  throws everything nearby.
- **Gravity flip** (G): everything floats up. **Slow-mo** (Space): watch the
  collapse frame by frame.
- **Challenge** (T): a tower of boxes and planks stands on a stone platform with
  a golden crate on top. Topple the tower and land the golden crate in the green
  GOAL zone. Score for every piece toppled plus a bonus for the crate.

## Controls

| Key | Action |
| --- | --- |
| 1–7 | Ball / Box / Plank / Wheel / Bomb / Grab / Erase |
| G | Flip gravity |
| Space | Slow motion |
| T | Start the tower challenge |
| R | Reset the world |
| C | Clear all parts |

## Run it

```sh
node serve.ts   # game/ is on http://localhost:8080
```

Hand it in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## How it works

- `game/src/physics.js` — a small rigid-body engine: circles and boxes, SAT
  collision, impulse resolution with friction, sleep for settled stacks.
- `game/src/world.js` — bodies, tools, bombs, particles, the tower challenge
  and scoring.
- `game/src/render.js` — canvas drawing: workshop backdrop, material looks,
  particles, title and win banners.
- `game/src/input.js` — mouse and keyboard, toolbar wiring.
- `game/src/audio.js` — procedural WebAudio thuds, booms and chimes.
- `game/src/shots.js` — the deterministic `?shot=start|play|end` scenes used
  for the screenshots.

MIT licensed. Built for the make.fun physics sandbox bounty.
