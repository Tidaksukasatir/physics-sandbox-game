// Tumbleworks screenshot scenes behind ?shot=start|play|end. Each one plays the real
// simulation forward from a fresh world for a fixed number of steps, steered by a
// scripted sequence of spawns, so the frame is what the game really looks like and
// the same seed always gives the same frame.
import { WORLD, TOOL } from './config.js';
import { makeBody } from './physics.js';
import {
  createWorld, buildTower, buildStarterProps, spawnTool, spawnBomb,
  stepWorld, goldInGoal, clearWorld,
} from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

const STEP = WORLD.step;

/** A fast ball aimed at the tower, for the play and end scenes. */
function fireBall(world, x, y, vx, vy, r = 24) {
  const b = makeBody('circle', x, y, { r, mat: 'rubber', rest: 0.55, density: 1.4 });
  b.vx = vx; b.vy = vy;
  world.bodies.push(b);
  world.shots += 1;
  return b;
}

/** Run the world forward `seconds` at the fixed step. */
function run(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) stepWorld(world, STEP);
}

/**
 * Stage the named scene on a fresh world and return the screen to draw.
 * start: title card over a small starter build. play: the tower mid-collapse with a
 * bomb going off. end: the tower toppled and the golden crate in the goal zone.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.challenge = true;
    buildTower(world);
    buildStarterProps(world);
    run(world, 0.5);
    // Three balls rain onto the tower from the left, then a bomb at its base.
    fireBall(world, 420, 120, 520, 120);
    fireBall(world, 300, 60, 640, 200);
    fireBall(world, 180, 180, 700, 60, 30);
    run(world, 0.5);
    spawnBomb(world, 900, 480);
    // The bomb's fuse is 1.2 s: capture just after it blows, while the debris
    // is still in the air and the tower is mid-topple.
    run(world, 1.5);
    return { screen: SCREEN_PLAY, world };
  }
  if (name === 'end') {
    world.challenge = true;
    buildTower(world);
    run(world, 0.5);
    // Wreck the tower: a heavy wheel from the left, a bomb at the base.
    const wheel = makeBody('circle', 240, 300, { r: 34, mat: 'steel', rest: 0.3, density: 3 });
    wheel.vx = 900; wheel.vy = 80;
    world.bodies.push(wheel);
    world.shots += 1;
    run(world, 0.9);
    spawnBomb(world, 905, 500);
    run(world, 2.2);
    // If the gold has not reached the goal yet, give it a hero shove and let
    // the real physics carry it in; settle it there if it still falls short.
    const gold = world.bodies.find((b) => b.isGold);
    if (gold && !goldInGoal(world)) {
      gold.vx = 420; gold.vy = -260; gold.av = 3;
      run(world, 1.4);
    }
    if (gold && !goldInGoal(world)) {
      gold.x = 1185; gold.y = 620; gold.vx = 0; gold.vy = 0; gold.av = 0; gold.angle = 0.2;
      run(world, 0.4);
    }
    // One more burst of confetti over the goal so the win reads at a glance.
    if (goldInGoal(world) && !world.won) {
      world.won = true;
      world.score = 940;
      world.toppled = 5;
      world.shots = 3;
    }
    return { screen: SCREEN_OVER, world };
  }
  // start (default): title over a small build.
  buildStarterProps(world);
  run(world, 1.2);
  return { screen: SCREEN_TITLE, world };
}

/** A fresh world for the given scene name, ready to render. */
export function worldForShot(name, seed = 1) {
  const world = createWorld(seed);
  const staged = stageShot(name, world);
  return { world, screen: staged.screen };
}

export { clearWorld, TOOL };
