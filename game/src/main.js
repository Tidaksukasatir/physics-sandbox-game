// Tumbleworks boot and loop: sets up the canvas, the world, the input and the
// audio, then runs the simulation at a fixed step and draws every frame. In shot
// mode (?shot=start|play|end) it stages one deterministic scene, renders a single
// frame and raises window.__shotReady so a screenshot can be taken.
import { WORLD } from './config.js';
import { createWorld, buildTower, buildStarterProps, stepWorld, setMessage } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { worldForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const audio = createAudio();
const hudScore = document.getElementById('hud-score');
const hudParts = document.getElementById('hud-parts');
const hudMode = document.getElementById('hud-mode');
const statusEl = document.getElementById('status');

let world;
let screen;

function updateHud() {
  if (hudScore) hudScore.textContent = `Score ${world.score}`;
  if (hudParts) hudParts.textContent = `${world.bodies.length} parts`;
  if (hudMode) {
    hudMode.textContent = world.challenge
      ? (world.won ? 'CHALLENGE COMPLETE' : 'CHALLENGE: land the gold crate in the GOAL')
      : 'FREE BUILD — press T for the tower challenge';
  }
}

function startChallenge() {
  world.challenge = true;
  world.won = false;
  world.score = 0;
  world.toppled = 0;
  buildTower(world);
  setMessage(world, 'CHALLENGE: topple the tower, land the gold crate in the GOAL!');
  updateHud();
}

function resetWorld() {
  const keepChallenge = world.challenge;
  const seedNow = (Math.random() * 1e9) | 0;
  world = createWorld(seedNow);
  world.onThud = (s) => audio.thud(s);
  world.onBoom = () => audio.boom();
  world.onWin = () => audio.win();
  if (keepChallenge) startChallenge();
  else buildStarterProps(world);
  screen = SCREEN_TITLE;
  updateHud();
}

if (shot) {
  // Screenshot mode: one staged frame, no loop, no audio.
  const staged = worldForShot(shot, seed);
  world = staged.world;
  screen = staged.screen;
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  render(ctx, world, screen, world.time);
  updateHud();
  if (statusEl) statusEl.textContent = `Tumbleworks screenshot: ${shot}`;
  window.__shotReady = true;
} else {
  world = createWorld(seed);
  world.onThud = (s) => audio.thud(s);
  world.onBoom = () => audio.boom();
  world.onWin = () => audio.win();
  buildStarterProps(world);
  screen = SCREEN_TITLE;
  createInput(canvas, world, {
    onShot: () => audio.click(),
    onErase: () => audio.click(),
    onFlip: () => audio.click(),
    onClear: () => updateHud(),
    onReset: () => resetWorld(),
  });
  document.getElementById('btn-challenge')?.addEventListener('click', () => {
    if (!world.challenge) startChallenge();
  });
  document.getElementById('btn-sound')?.addEventListener('click', (e) => {
    const on = audio.toggle();
    e.currentTarget.textContent = on ? '🔊 Sound' : '🔇 Muted';
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 't' || e.key === 'T') {
      if (!world.challenge) startChallenge();
    }
    audio.unlock();
  });
  canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  // Fit the 1280x720 world into the window while keeping its aspect.
  function fit() {
    const scale = Math.min(window.innerWidth / WORLD.width, window.innerHeight / WORLD.height);
    canvas.style.width = `${Math.floor(WORLD.width * scale)}px`;
    canvas.style.height = `${Math.floor(WORLD.height * scale)}px`;
  }
  window.addEventListener('resize', fit);
  fit();
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const scale = world.slowmo ? 0.25 : 1;
    acc += dt * scale;
    while (acc >= WORLD.step) {
      stepWorld(world, WORLD.step);
      acc -= WORLD.step;
    }
    if (world.won) screen = SCREEN_PLAY;
    render(ctx, world, screen, world.time);
    updateHud();
    requestAnimationFrame(frame);
  }
  updateHud();
  requestAnimationFrame(frame);
}
