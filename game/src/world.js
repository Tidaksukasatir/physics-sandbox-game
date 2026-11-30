// Tumbleworks world: the bodies, the tools that make them, the particles, the
// challenge (topple the tower, land the golden crate in the goal zone) and the score.
// The world owns no rendering and no input — it just holds state and steps it.
import { WORLD, TOOL, SIZES, CHALLENGE, LIMITS, MAT } from './config.js';
import { makeBody, stepBodies } from './physics.js';

/** Deterministic RNG (mulberry32) so a seed always builds the same scene. */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;

export function createWorld(seed = 1) {
  return {
    seed,
    rand: rng(seed),
    bodies: [],
    particles: [],
    tool: TOOL.BALL,
    gravity: WORLD.gravity,
    flipped: false,
    slowmo: false,
    shake: 0,
    time: 0,
    score: 0,
    toppled: 0,
    shots: 0,
    won: false,
    winTime: 0,
    challenge: false,
    message: '',
    messageAt: 0,
    drag: null,
  };
}

export function addBody(world, body) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  body.id = nextId;
  nextId += 1;
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
}

export function spawnTool(world, tool, x, y) {
  const r = world.rand;
  if (tool === TOOL.BALL) {
    return addBody(world, makeBody('circle', x, y, {
      r: SIZES.ball, mat: 'rubber', rest: 0.55, friction: 0.35, density: 1.2,
    }));
  }
  if (tool === TOOL.BOX) {
    return addBody(world, makeBody('box', x, y, {
      w: SIZES.box, h: SIZES.box, mat: 'wood', angle: (r() - 0.5) * 0.2,
    }));
  }
  if (tool === TOOL.PLANK) {
    return addBody(world, makeBody('box', x, y, {
      w: SIZES.plankW, h: SIZES.plankH, mat: 'wood', angle: (r() - 0.5) * 0.5, density: 0.7,
    }));
  }
  if (tool === TOOL.WHEEL) {
    const b = addBody(world, makeBody('circle', x, y, {
      r: SIZES.wheel, mat: 'steel', rest: 0.35, friction: 0.15, density: 2.2,
    }));
    if (b) b.av = (r() - 0.5) * 6;
    return b;
  }
  return null;
}

/** A bomb: a heavy ball that detonates on its first hard impact (or after 1.2 s). */
export function spawnBomb(world, x, y) {
  const b = addBody(world, makeBody('circle', x, y, {
    r: SIZES.bomb, mat: 'stone', rest: 0.2, friction: 0.5, density: 3,
  }));
  if (b) { b.fuse = 1.2; b.isBomb = true; }
  return b;
}

export function explode(world, x, y, radius = LIMITS.bombRadius, power = LIMITS.bombPower) {
  world.shake = 14;
  burst(world, x, y, 46, '#ff9a3c', 260);
  burst(world, x, y, 26, '#5a5a5a', 160);
  for (const b of world.bodies) {
    if (b.static || b.invMass === 0) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius + 40) continue;
    const fall = 1 - Math.min(d / radius, 1);
    const f = power * fall;
    b.vx += (dx / d) * f;
    b.vy += (dy / d) * f - 260 * fall;
    b.av += (world.rand() - 0.5) * 14 * fall;
    b.sleep = 0;
  }
}

export function burst(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    if (world.particles.length >= LIMITS.maxParticles) return;
    const a = world.rand() * Math.PI * 2;
    const s = speed * (0.3 + world.rand() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 60,
      life: 0.5 + world.rand() * 0.6,
      age: 0,
      size: 2 + world.rand() * 5,
      color,
    });
  }
}

/** The challenge tower: stacked boxes and planks on a stone platform, gold crate on top. */
export function buildTower(world) {
  const px = CHALLENGE.platformX, py = CHALLENGE.platformY;
  addBody(world, makeBody('box', px + CHALLENGE.platformW / 2, py + CHALLENGE.platformH / 2, {
    w: CHALLENGE.platformW, h: CHALLENGE.platformH, mat: 'stone', static: true,
  }));
  const bx = px + 30;
  const bw = 54, bh = 54;
  // Two columns of boxes with a plank floor between them, three storeys high.
  for (let floor = 0; floor < 3; floor += 1) {
    const y = py - bh / 2 - floor * (bh + 16);
    addBody(world, makeBody('box', bx, y, { w: bw, h: bh, mat: 'wood' }));
    addBody(world, makeBody('box', bx + 150, y, { w: bw, h: bh, mat: 'wood' }));
    addBody(world, makeBody('box', bx + 75, y - bh / 2 - 8, {
      w: 190, h: 14, mat: 'wood', density: 0.6,
    }));
  }
  // The golden crate crowns the tower.
  const gold = addBody(world, makeBody('box', bx + 75, py - 3 * (bh + 16) - 40, {
    w: 46, h: 46, mat: 'gold', isGold: true, density: 0.9,
  }));
  return gold;
}

/** A few starter props so the sandbox never opens empty. */
export function buildStarterProps(world) {
  const r = world.rand;
  for (let i = 0; i < 3; i += 1) {
    addBody(world, makeBody('box', 300 + i * 90, WORLD.floorY - 22 - i * 4, {
      w: 44, h: 44, mat: 'wood', angle: (r() - 0.5) * 0.15,
    }));
  }
  addBody(world, makeBody('circle', 620, WORLD.floorY - 22, {
    r: 24, mat: 'rubber', rest: 0.6,
  }));
  addBody(world, makeBody('box', 700, WORLD.floorY - 8, {
    w: 130, h: 16, mat: 'wood', angle: 0.06, density: 0.6,
  }));
}

/** Is the golden crate inside the goal zone? */
export function goldInGoal(world) {
  const gold = world.bodies.find((b) => b.isGold);
  if (!gold) return false;
  return gold.x > CHALLENGE.goalX && gold.x < CHALLENGE.goalX + CHALLENGE.goalW
    && gold.y > CHALLENGE.goalY - 40 && gold.y < CHALLENGE.goalY + CHALLENGE.goalH + 40;
}

export function setMessage(world, text) {
  world.message = text;
  world.messageAt = world.time;
}

export function flipGravity(world) {
  world.flipped = !world.flipped;
  world.gravity = world.flipped ? -WORLD.gravity * 0.9 : WORLD.gravity;
  setMessage(world, world.flipped ? 'GRAVITY FLIPPED — everything floats up!' : 'Gravity back to normal');
}

export function clearWorld(world) {
  world.bodies = world.bodies.filter((b) => b.static);
  world.particles = [];
  world.score = 0;
  world.toppled = 0;
  world.shots = 0;
  world.won = false;
  setMessage(world, 'Sandbox cleared');
}

/** Step the world one fixed step; handles bombs, impacts, scoring and the win. */
export function stepWorld(world, dt) {
  world.time += dt;
  const onImpact = (b, speed, at) => {
    if (speed > 420) {
      const p = at ?? { x: b.x, y: b.y };
      burst(world, p.x, p.y, Math.min(8, Math.floor(speed / 120)), '#ffffff', 120);
      if (world.onThud) world.onThud(Math.min(speed, 900));
    }
  };
  stepBodies(world.bodies, dt, world.gravity, onImpact);
  // Bombs: fuse burns, then boom on impact or timeout.
  for (const b of [...world.bodies]) {
    if (!b.isBomb) continue;
    b.fuse -= dt;
    if (b.fuse <= 0) {
      removeBody(world, b);
      explode(world, b.x, b.y);
      if (world.onBoom) world.onBoom();
    }
  }
  // Particles age and fall.
  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life && p.y < WORLD.height + 20);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
  // Challenge scoring: count tower pieces that have fallen off the platform.
  if (world.challenge && !world.won) {
    let fallen = 0;
    for (const b of world.bodies) {
      if (b.static || b.isGold) continue;
      if (b.y > CHALLENGE.platformY + 30 && b.x < CHALLENGE.platformX - 10) fallen += 1;
    }
    const gained = fallen - world.toppled;
    if (gained > 0) {
      world.toppled = fallen;
      world.score += gained * 25;
    }
    if (goldInGoal(world)) {
      world.won = true;
      world.winTime = world.time;
      world.score += 500 + Math.max(0, 300 - world.shots * 20);
      burst(world, CHALLENGE.goalX + 65, CHALLENGE.goalY - 20, 80, MAT.gold, 320);
      setMessage(world, 'CHALLENGE COMPLETE!');
      if (world.onWin) world.onWin();
    }
  }
}

/** The body under a point (topmost first), for grab/erase. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.static) continue;
    if (b.kind === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const dx = x - b.x, dy = y - b.y;
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}
