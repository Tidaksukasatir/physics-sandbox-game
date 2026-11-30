// Tumbleworks input: mouse (place, drag, erase) and keyboard (tools, gravity,
// slow-mo, reset). The toolbar is DOM buttons in index.html; this module wires
// them to the world and keeps the mouse state the game loop reads.
import { TOOL } from './config.js';
import { spawnTool, spawnBomb, bodyAt, removeBody, flipGravity, clearWorld, setMessage } from './world.js';

const KEYS = {
  1: TOOL.BALL, 2: TOOL.BOX, 3: TOOL.PLANK, 4: TOOL.WHEEL,
  5: TOOL.BOMB, 6: TOOL.GRAB, 7: TOOL.ERASE,
};

export function createInput(canvas, world, hooks) {
  const input = {
    mouseX: 0, mouseY: 0, down: false, placing: false,
    tool: TOOL.BALL,
  };

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  function setTool(tool) {
    input.tool = tool;
    world.tool = tool;
    document.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  canvas.addEventListener('mousedown', (e) => {
    const p = toWorld(e);
    input.mouseX = p.x; input.mouseY = p.y;
    input.down = true;
    if (input.tool === TOOL.GRAB) {
      const b = bodyAt(world, p.x, p.y);
      if (b) {
        world.drag = { body: b, ox: b.x - p.x, oy: b.y - p.y };
        b.sleep = 0;
      }
    } else if (input.tool === TOOL.ERASE) {
      const b = bodyAt(world, p.x, p.y);
      if (b) { removeBody(world, b); hooks.onErase?.(); }
    } else if (input.tool === TOOL.BOMB) {
      spawnBomb(world, p.x, p.y);
      world.shots += 1;
      hooks.onShot?.();
    } else {
      spawnTool(world, input.tool, p.x, p.y);
      world.shots += 1;
      input.placing = true;
      hooks.onShot?.();
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toWorld(e);
    input.mouseX = p.x; input.mouseY = p.y;
    if (world.drag) {
      const b = world.drag.body;
      b.x = p.x + world.drag.ox;
      b.y = p.y + world.drag.oy;
      b.vx = 0; b.vy = 0; b.av = 0;
      b.sleep = 0;
    } else if (input.down && input.placing && (input.tool === TOOL.BALL || input.tool === TOOL.BOX)) {
      // Hold to pour parts: one every few frames while the button is held.
      if (Math.random() < 0.25) spawnTool(world, input.tool, p.x, p.y);
    }
  });

  window.addEventListener('mouseup', () => {
    input.down = false;
    input.placing = false;
    world.drag = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '7') setTool(KEYS[e.key]);
    else if (e.key === 'g' || e.key === 'G') { flipGravity(world); hooks.onFlip?.(); }
    else if (e.key === ' ') { world.slowmo = !world.slowmo; setMessage(world, world.slowmo ? 'SLOW-MO on' : 'Full speed'); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') { hooks.onReset?.(); }
    else if (e.key === 'c' || e.key === 'C') { clearWorld(world); hooks.onClear?.(); }
  });

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });
  document.getElementById('btn-flip')?.addEventListener('click', () => { flipGravity(world); hooks.onFlip?.(); });
  document.getElementById('btn-slow')?.addEventListener('click', () => {
    world.slowmo = !world.slowmo;
    setMessage(world, world.slowmo ? 'SLOW-MO on' : 'Full speed');
  });
  document.getElementById('btn-clear')?.addEventListener('click', () => { clearWorld(world); hooks.onClear?.(); });
  document.getElementById('btn-reset')?.addEventListener('click', () => hooks.onReset?.());

  setTool(TOOL.BALL);
  return input;
}
