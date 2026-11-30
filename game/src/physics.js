// Tumbleworks physics: a small rigid-body engine for circles and boxes.
// Bodies carry position, velocity, angle and angular velocity; the world steps them
// with fixed timesteps, resolves contacts with impulses, and keeps everything inside
// the floor and walls. No library — just vectors, SAT and impulse math.
import { WORLD } from './config.js';

export function vec(x = 0, y = 0) { return { x, y }; }
export function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function scale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function dot(a, b) { return a.x * b.x + a.y * b.y; }
export function cross(a, b) { return a.x * b.y - a.y * b.x; }
export function len(a) { return Math.hypot(a.x, a.y); }
export function norm(a) {
  const l = len(a);
  return l < 1e-9 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l };
}
export function perp(a) { return { x: -a.y, y: a.x }; }
export function rotate(a, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}

/** A body: kind 'circle' | 'box', plus the material name for its colour. */
export function makeBody(kind, x, y, opts = {}) {
  const density = opts.density ?? 1;
  let mass, inertia;
  if (kind === 'circle') {
    const r = opts.r ?? 20;
    mass = Math.PI * r * r * density / 1000;
    inertia = 0.5 * mass * r * r;
  } else {
    const w = opts.w ?? 40, h = opts.h ?? 40;
    mass = w * h * density / 1000;
    inertia = mass * (w * w + h * h) / 12;
  }
  return {
    id: 0,
    kind,
    x, y,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    av: opts.av ?? 0,
    r: opts.r ?? 0,
    w: opts.w ?? 0,
    h: opts.h ?? 0,
    mass,
    invMass: opts.static ? 0 : 1 / mass,
    inertia,
    invInertia: opts.static ? 0 : 1 / inertia,
    rest: opts.rest ?? 0.25,
    friction: opts.friction ?? 0.45,
    mat: opts.mat ?? 'wood',
    isGold: !!opts.isGold,
    static: !!opts.static,
    sleep: 0,
  };
}

/** The four corners of a box body, in world space. */
export function boxCorners(b) {
  const hw = b.w / 2, hh = b.h / 2;
  return [
    rotate({ x: -hw, y: -hh }, b.angle),
    rotate({ x: hw, y: -hh }, b.angle),
    rotate({ x: hw, y: hh }, b.angle),
    rotate({ x: -hw, y: hh }, b.angle),
  ].map((p) => ({ x: p.x + b.x, y: p.y + b.y }));
}

function project(corners, axis) {
  let min = Infinity, max = -Infinity;
  for (const c of corners) {
    const d = dot(c, axis);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function overlap(a, b) { return Math.min(a.max, b.max) - Math.max(a.min, b.min); }

/**
 * Find the contact between two bodies, or null. Returns {nx, ny, depth, px, py}
 * (a unit normal pointing from a to b, the penetration, and a contact point).
 */
export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') {
    const d = sub(b, a);
    const dist = len(d);
    const depth = a.r + b.r - dist;
    if (depth <= 0) return null;
    const n = dist < 1e-6 ? { x: 1, y: 0 } : scale(d, 1 / dist);
    const p = { x: a.x + n.x * (a.r - depth / 2), y: a.y + n.y * (a.r - depth / 2) };
    return { nx: n.x, ny: n.y, depth, px: p.x, py: p.y };
  }
  if (a.kind === 'circle' && b.kind === 'box') {
    const c = collideBoxCircle(b, a);
    return c ? { nx: -c.nx, ny: -c.ny, depth: c.depth, px: c.px, py: c.py } : null;
  }
  if (a.kind === 'box' && b.kind === 'circle') return collideBoxCircle(a, b);
  // box-box: SAT on both boxes' face axes.
  const ca = boxCorners(a), cb = boxCorners(b);
  const axes = [
    rotate({ x: 1, y: 0 }, a.angle),
    rotate({ x: 0, y: 1 }, a.angle),
    rotate({ x: 1, y: 0 }, b.angle),
    rotate({ x: 0, y: 1 }, b.angle),
  ];
  let bestDepth = Infinity, bestAxis = null;
  for (const axis of axes) {
    const pa = project(ca, axis), pb = project(cb, axis);
    const o = overlap(pa, pb);
    if (o <= 0) return null;
    if (o < bestDepth) { bestDepth = o; bestAxis = axis; }
  }
  const d = sub(b, a);
  if (dot(bestAxis, d) < 0) bestAxis = scale(bestAxis, -1);
  // Contact point: the deepest corner of b inside a (or vice versa).
  let px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  let deepest = -Infinity;
  for (const c of cb) {
    const rel = sub(c, a);
    const local = rotate(rel, -a.angle);
    const pen = Math.min(a.w / 2 - Math.abs(local.x), a.h / 2 - Math.abs(local.y));
    if (pen > deepest) { deepest = pen; px = c.x; py = c.y; }
  }
  return { nx: bestAxis.x, ny: bestAxis.y, depth: bestDepth, px, py };
}

function collideBoxCircle(box, circle) {
  const local = rotate(sub(circle, box), -box.angle);
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, local.x));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, local.y));
  const closestLocal = { x: cx, y: cy };
  const closest = add(rotate(closestLocal, box.angle), box);
  const d = sub(circle, closest);
  const dist = len(d);
  if (dist >= circle.r) {
    // Centre inside the box: push out along the smallest penetration axis.
    if (Math.abs(local.x) < box.w / 2 && Math.abs(local.y) < box.h / 2) {
      const px = box.w / 2 - Math.abs(local.x);
      const py = box.h / 2 - Math.abs(local.y);
      if (px < py) {
        const n = rotate({ x: Math.sign(local.x) || 1, y: 0 }, box.angle);
        return { nx: n.x, ny: n.y, depth: px + circle.r, px: closest.x, py: closest.y };
      }
      const n = rotate({ x: 0, y: Math.sign(local.y) || 1 }, box.angle);
      return { nx: n.x, ny: n.y, depth: py + circle.r, px: closest.x, py: closest.y };
    }
    return null;
  }
  const n = dist < 1e-6 ? rotate({ x: 0, y: -1 }, box.angle) : scale(d, 1 / dist);
  return { nx: n.x, ny: n.y, depth: circle.r - dist, px: closest.x, py: closest.y };
}

/** Velocity of a body at a world point (linear + angular). */
function pointVelocity(b, p) {
  const r = sub(p, b);
  return { x: b.vx - b.av * r.y, y: b.vy + b.av * r.x };
}

function applyImpulse(b, impulse, p) {
  if (b.invMass === 0) return;
  b.vx += impulse.x * b.invMass;
  b.vy += impulse.y * b.invMass;
  const r = sub(p, b);
  b.av += b.invInertia * cross(r, impulse);
}

/** Resolve one contact with an impulse, plus Coulomb friction. */
export function resolveContact(a, b, c) {
  const n = { x: c.nx, y: c.ny };
  const p = { x: c.px, y: c.py };
  const rv = sub(pointVelocity(b, p), pointVelocity(a, p));
  const vn = dot(rv, n);
  if (vn < 0) {
    const ra = sub(p, a), rb = sub(p, b);
    const rnA = cross(ra, n), rnB = cross(rb, n);
    const kn = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
    const rest = Math.max(a.rest, b.rest);
    const jn = -(vn * (1 + rest)) / Math.max(kn, 1e-9);
    const impulse = scale(n, jn);
    applyImpulse(a, scale(impulse, -1), p);
    applyImpulse(b, impulse, p);
    // Friction: tangent impulse clamped by the normal impulse.
    const t = perp(n);
    const vt = dot(rv, t);
    const rtA = cross(ra, t), rtB = cross(rb, t);
    const kt = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / Math.max(kt, 1e-9);
    jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
    const fImpulse = scale(t, jt);
    applyImpulse(a, scale(fImpulse, -1), p);
    applyImpulse(b, fImpulse, p);
  }
  // Positional correction: split the penetration by inverse mass.
  const percent = 0.6, slop = 0.5;
  const corr = Math.max(c.depth - slop, 0) * percent / (a.invMass + b.invMass + 1e-9);
  a.x -= n.x * corr * a.invMass;
  a.y -= n.y * corr * a.invMass;
  b.x += n.x * corr * b.invMass;
  b.y += n.y * corr * b.invMass;
}

/** Keep a body inside the floor and side walls; returns impact speed for sound/particles. */
export function collideWalls(b) {
  let impact = 0;
  const floor = WORLD.floorY;
  if (b.kind === 'circle') {
    if (b.y + b.r > floor) {
      impact = Math.max(impact, Math.abs(b.vy));
      b.y = floor - b.r;
      if (b.vy > 0) b.vy = -b.vy * b.rest;
      b.vx *= 0.995;
      b.av *= 0.98;
    }
    if (b.y - b.r < 0) { b.y = b.r; if (b.vy < 0) b.vy = -b.vy * b.rest; }
    if (b.x - b.r < 0) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx * b.rest; }
    if (b.x + b.r > WORLD.width) { b.x = WORLD.width - b.r; if (b.vx > 0) b.vx = -b.vx * b.rest; }
  } else {
    // Boxes rest on their lowest corner; approximate with the rotated half-extents.
    const c = Math.abs(Math.cos(b.angle)), s = Math.abs(Math.sin(b.angle));
    const ex = (b.w * c + b.h * s) / 2;
    const ey = (b.w * s + b.h * c) / 2;
    if (b.y + ey > floor) {
      impact = Math.max(impact, Math.abs(b.vy));
      b.y = floor - ey;
      if (b.vy > 0) b.vy = -b.vy * b.rest;
      b.vx *= 0.99;
      b.av *= 0.9;
    }
    if (b.y - ey < 0) { b.y = ey; if (b.vy < 0) b.vy = -b.vy * b.rest; }
    if (b.x - ex < 0) { b.x = ex; if (b.vx < 0) b.vx = -b.vx * b.rest; }
    if (b.x + ex > WORLD.width) { b.x = WORLD.width - ex; if (b.vx > 0) b.vx = -b.vx * b.rest; }
  }
  return impact;
}

/** One fixed step: gravity, integrate, wall contacts, then pairwise contacts. */
export function stepBodies(bodies, dt, gravity, onImpact) {
  for (const b of bodies) {
    if (b.static || b.invMass === 0) continue;
    b.vy += gravity * dt;
    b.vx *= 0.999;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    b.av *= 0.995;
    const impact = collideWalls(b);
    if (impact > 260 && onImpact) onImpact(b, impact);
    // Put nearly-still bodies to sleep so towers stop jittering.
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < 6) {
      b.sleep += dt;
      if (b.sleep > 0.6) { b.vx = 0; b.vy = 0; b.av = 0; }
    } else b.sleep = 0;
  }
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const a = bodies[i], b = bodies[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      const c = collide(a, b);
      if (c) {
        resolveContact(a, b, c);
        if (onImpact) {
          const rel = Math.abs((b.vx - a.vx) * c.nx + (b.vy - a.vy) * c.ny);
          if (rel > 320) onImpact(b, rel, { x: c.px, y: c.py });
        }
      }
    }
  }
}
