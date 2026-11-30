// Tumbleworks renderer: draws the world on a canvas — a warm workshop backdrop,
// the stone platform and goal zone, every body with a material look, particles, and
// the title / win banners. The toolbar itself is DOM in index.html, not canvas.
import { WORLD, CHALLENGE, MAT } from './config.js';
import { boxCorners } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const MAT_FILL = {
  wood: MAT.wood, steel: MAT.steel, rubber: MAT.rubber, gold: MAT.gold, stone: MAT.stone,
};
const MAT_EDGE = {
  wood: MAT.woodDark, steel: MAT.steelDark, rubber: MAT.rubberDark, gold: MAT.goldDark, stone: MAT.stoneDark,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, '#2b3a55');
  g.addColorStop(0.55, '#3a2f4d');
  g.addColorStop(1, '#4d3a2f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Faint blueprint grid.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD.width; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.height); ctx.stroke();
  }
  for (let y = 0; y <= WORLD.height; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.width, y); ctx.stroke();
  }
  // Sun / lamp glow top-left.
  const glow = ctx.createRadialGradient(180, 110, 10, 180, 110, 260);
  glow.addColorStop(0, 'rgba(255,214,140,0.20)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 480, 380);
  // Distant hills, so the field has depth.
  ctx.fillStyle = 'rgba(20,26,40,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  for (let x = 0; x <= WORLD.width; x += 80) {
    ctx.lineTo(x, WORLD.floorY - 40 - Math.sin(x * 0.008 + 1) * 26);
  }
  ctx.lineTo(WORLD.width, WORLD.floorY);
  ctx.closePath();
  ctx.fill();
  // Wooden floor.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(0, WORLD.floorY, WORLD.width, WORLD.height - WORLD.floorY);
  ctx.fillStyle = '#7d5732';
  ctx.fillRect(0, WORLD.floorY, WORLD.width, 8);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  for (let x = 0; x < WORLD.width; x += 96) {
    ctx.beginPath(); ctx.moveTo(x, WORLD.floorY + 8); ctx.lineTo(x, WORLD.height); ctx.stroke();
  }
  void time;
}

function drawGoal(ctx, world, time) {
  const gx = CHALLENGE.goalX, gy = CHALLENGE.goalY;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = world.won ? '#37d67a' : `rgba(55,214,122,${0.25 + pulse * 0.15})`;
  roundRect(ctx, gx, gy, CHALLENGE.goalW, CHALLENGE.goalH, 10);
  ctx.fill();
  ctx.strokeStyle = '#37d67a';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#0d2b1a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', gx + CHALLENGE.goalW / 2, gy + CHALLENGE.goalH / 2 + 7);
  ctx.restore();
}

function drawBody(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const fill = MAT_FILL[b.mat] ?? '#888';
  const edge = MAT_EDGE[b.mat] ?? '#555';
  if (b.kind === 'circle') {
    if (b.isBomb) {
      ctx.fillStyle = '#22242a';
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r - 2, 0, Math.PI * 2); ctx.stroke();
      // Sparking fuse.
      const f = b.fuse ?? 0;
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -b.r);
      ctx.quadraticCurveTo(8, -b.r - 10, 2 + Math.sin(time * 30) * 4, -b.r - 16);
      ctx.stroke();
      ctx.fillStyle = f < 0.4 && Math.sin(time * 40) > 0 ? '#ff5a3c' : '#ffd23c';
      ctx.beginPath(); ctx.arc(2, -b.r - 16, 3.5, 0, Math.PI * 2); ctx.fill();
    } else {
      const g = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, '#ffffff55');
      g.addColorStop(0.35, fill);
      g.addColorStop(1, edge);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = edge; ctx.lineWidth = 2.5;
      ctx.stroke();
      // A hub so rolling reads on screen.
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.7, 0); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const hw = b.w / 2, hh = b.h / 2;
    ctx.fillStyle = fill;
    roundRect(ctx, -hw, -hh, b.w, b.h, 4);
    ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 2.5;
    ctx.stroke();
    // Wood grain / steel rivets / gold shine.
    if (b.mat === 'wood') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-hw + 6, 0); ctx.lineTo(hw - 6, 0); ctx.stroke();
    } else if (b.mat === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (b.mat === 'gold') {
      ctx.fillStyle = '#fff3b0';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    } else if (b.mat === 'stone') {
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath(); ctx.moveTo(-hw + (b.w * i) / 4, -hh); ctx.lineTo(-hw + (b.w * i) / 4, hh); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The title card on the start screen. */
function drawTitle(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,14,24,0.55)';
  roundRect(ctx, 340, 150, 600, 210, 18);
  ctx.fill();
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('TUMBLEWORKS', 640, 225);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px sans-serif';
  ctx.fillText('Build it up. Knock it down.', 640, 268);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#cdd6e4';
  ctx.fillText('Pick a tool, drop parts, then wreck the tower', 640, 300);
  ctx.fillText('and land the golden crate in the GOAL zone.', 640, 328);
  ctx.restore();
}

function drawWin(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,24,14,0.7)';
  roundRect(ctx, 390, 230, 500, 170, 18);
  ctx.fill();
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CHALLENGE COMPLETE!', 640, 295);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(`Score ${world.score}  ·  ${world.shots} shots  ·  ${world.toppled} pieces toppled`, 640, 340);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#cdd6e4';
  ctx.fillText('Press R to rebuild the tower and go again.', 640, 372);
  ctx.restore();
}

function drawMessage(ctx, world) {
  if (!world.message || world.won) return;
  const age = world.time - world.messageAt;
  if (age > 3) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - (age - 2));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(world.message, WORLD.width / 2, 120);
  ctx.restore();
}

/** Draw one frame. `screen` is title/play/over; `time` is the world clock. */
export function render(ctx, world, screen, time) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, time);
  drawGoal(ctx, world, time);
  for (const b of world.bodies) drawBody(ctx, b, time);
  drawParticles(ctx, world.particles);
  if (screen === SCREEN_TITLE) drawTitle(ctx);
  if (screen === SCREEN_OVER || world.won) drawWin(ctx, world);
  drawMessage(ctx, world);
  ctx.restore();
  void boxCorners;
}
