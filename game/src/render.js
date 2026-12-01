// SHARDSTORM drawing: a neon vector look on one canvas. A single HUD bar
// across the top carries score, chain, wave and lives; the title, wave
// banner and game-over settlement card are drawn over the same field.

import { CHAIN, HUD_HEIGHT, POWER_KINDS, SHIP, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const STAR_COUNT = 110;
const stars = [];
for (let i = 0; i < STAR_COUNT; i += 1) {
  stars.push({
    x: ((i * 173) % VIEW.width),
    y: ((i * 269) % VIEW.height),
    size: (i % 3) + 1,
    speed: 12 + (i % 5) * 9,
  });
}

function drawField(ctx, state, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#070b1e');
  gradient.addColorStop(0.55, '#0a1030');
  gradient.addColorStop(1, '#12082b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#a9c8ff';
  for (const star of stars) {
    const y = (star.y + time * star.speed) % VIEW.height;
    ctx.globalAlpha = 0.35 + (star.size / 3) * 0.5;
    ctx.fillRect(star.x, y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(89,242,255,0.07)';
  ctx.lineWidth = 1;
  for (let gx = 80; gx < VIEW.width; gx += 80) {
    ctx.beginPath(); ctx.moveTo(gx, HUD_HEIGHT); ctx.lineTo(gx, VIEW.height); ctx.stroke();
  }
  for (let gy = HUD_HEIGHT + 80; gy < VIEW.height; gy += 80) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(VIEW.width, gy); ctx.stroke();
  }
  if (state) drawEntities(ctx, state);
}

function polygon(ctx, x, y, radius, sides, rotation, color, fill) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = color; ctx.fill(); }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawEntities(ctx, state) {
  for (const drop of state.drops) {
    const spec = POWER_KINDS[drop.kind];
    ctx.save();
    ctx.shadowColor = spec.color;
    ctx.shadowBlur = 14;
    polygon(ctx, drop.x, drop.y, drop.radius, 6, drop.age * 2, spec.color, false);
    ctx.fillStyle = spec.color;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.label, drop.x, drop.y + 1);
    ctx.restore();
  }
  for (const foe of state.foes) drawFoe(ctx, foe);
  for (const shot of state.foeShots) {
    ctx.save();
    ctx.shadowColor = '#ff5470';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff8296';
    ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const shot of state.shots) {
    ctx.save();
    ctx.shadowColor = '#59f2ff';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#d9fbff';
    ctx.beginPath(); ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (state.ship.alive) drawShip(ctx, state);
  for (const p of state.effects.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const t of state.effects.texts) {
    ctx.globalAlpha = Math.max(0, 1 - t.age / t.life);
    ctx.fillStyle = t.color;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawFoe(ctx, foe) {
  ctx.save();
  ctx.shadowColor = foe.color;
  ctx.shadowBlur = 13;
  const color = foe.flash > 0.4 ? '#ffffff' : foe.color;
  if (foe.kind === 'dart') {
    polygon(ctx, foe.x, foe.y, foe.radius, 3, Math.atan2(foe.vy, foe.vx) + Math.PI / 2, color, true);
  } else if (foe.kind === 'weaver') {
    polygon(ctx, foe.x, foe.y, foe.radius, 4, foe.age * 2.2, color, true);
  } else if (foe.kind === 'orbiter') {
    polygon(ctx, foe.x, foe.y, foe.radius, 6, foe.age * 1.6, color, false);
    polygon(ctx, foe.x, foe.y, foe.radius * 0.45, 6, -foe.age * 2.4, color, true);
  } else if (foe.kind === 'lancer') {
    const aim = foe.state === 'stalk' ? foe.age : Math.atan2(foe.aimY || 0, foe.aimX || 1);
    polygon(ctx, foe.x, foe.y, foe.radius + (foe.state === 'windup' ? 3 : 0), 3, aim + Math.PI / 2, foe.state === 'windup' ? '#ffffff' : color, true);
  } else if (foe.kind === 'carrier') {
    polygon(ctx, foe.x, foe.y, foe.radius, 8, foe.age * 0.7, color, false);
    polygon(ctx, foe.x, foe.y, foe.radius * 0.55, 4, -foe.age, color, true);
  } else if (foe.kind === 'warden') {
    drawBoss(ctx, foe, color);
  }
  ctx.restore();
  if (foe.maxHp > 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(foe.x - foe.radius, foe.y - foe.radius - 11, foe.radius * 2, 4);
    ctx.fillStyle = foe.color;
    ctx.fillRect(foe.x - foe.radius, foe.y - foe.radius - 11, foe.radius * 2 * (foe.hp / foe.maxHp), 4);
  }
}

function drawBoss(ctx, foe, color) {
  polygon(ctx, foe.x, foe.y, foe.radius, 8, foe.age * 0.5, color, false);
  polygon(ctx, foe.x, foe.y, foe.radius * 0.72, 6, -foe.age * 0.9, color, true);
  polygon(ctx, foe.x, foe.y, foe.radius * 0.34, 4, foe.age * 1.7, '#ffffff', true);
  ctx.fillStyle = color;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`WARDEN · PHASE ${foe.phase}`, foe.x, foe.y + foe.radius + 24);
}

function drawShip(ctx, state) {
  const ship = state.ship;
  const angle = Math.atan2(ship.aimY, ship.aimX);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.shieldTimer > 0) {
    ctx.strokeStyle = 'rgba(89,242,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, SHIP.radius + 9 + Math.sin(state.elapsed * 9) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.shadowColor = '#59f2ff';
  ctx.shadowBlur = 15;
  ctx.rotate(angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -SHIP.radius - 4);
  ctx.lineTo(SHIP.radius * 0.85, SHIP.radius);
  ctx.lineTo(0, SHIP.radius * 0.45);
  ctx.lineTo(-SHIP.radius * 0.85, SHIP.radius);
  ctx.closePath();
  ctx.fillStyle = '#59f2ff';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.88)';
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.fillStyle = '#59f2ff';
  ctx.fillRect(0, HUD_HEIGHT - 2, VIEW.width, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8affff';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(`SCORE ${String(state.score).padStart(7, '0')}`, 18, HUD_HEIGHT / 2);
  ctx.fillStyle = state.chain > 1 ? '#ffd94a' : '#5d7ba6';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(`CHAIN x${state.chain}`, 330, HUD_HEIGHT / 2);
  const chainFrac = Math.max(0, Math.min(1, state.chainTimer / CHAIN.windowSeconds));
  ctx.fillStyle = 'rgba(255,217,74,0.3)';
  ctx.fillRect(330, HUD_HEIGHT - 8, 120, 3);
  ctx.fillStyle = '#ffd94a';
  ctx.fillRect(330, HUD_HEIGHT - 8, 120 * chainFrac, 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.bossWave ? '#ff5470' : '#e8fbff';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(state.bossWave ? `WAVE ${state.wave} · WARDEN` : `WAVE ${state.wave}`, VIEW.width / 2, HUD_HEIGHT / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8296';
  ctx.font = 'bold 19px monospace';
  let livesText = '';
  for (let i = 0; i < state.lives; i += 1) livesText += '▲ ';
  ctx.fillText(`LIVES ${livesText}`, VIEW.width - 18, HUD_HEIGHT / 2);
}

function drawTitle(ctx, state, time) {
  drawField(ctx, null, time);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = '#59f2ff';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#e8fbff';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('SHARDSTORM', VIEW.width / 2, 250);
  ctx.restore();
  ctx.fillStyle = '#ff5470';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('NEON VECTOR WAVE DEFENSE', VIEW.width / 2, 302);
  ctx.fillStyle = '#a9c8ff';
  ctx.font = '19px monospace';
  ctx.fillText('WASD / ARROWS — fly        MOUSE — aim        HOLD CLICK / SPACE — fire', VIEW.width / 2, 392);
  ctx.fillText('Chain kills to raise the multiplier. Graze enemy fire to feed it faster.', VIEW.width / 2, 428);
  ctx.fillText('Five shard kinds. A Warden every fifth wave. Cores drop: rapid, spread, shield, bomb, life.', VIEW.width / 2, 464);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 23px monospace';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 548);
  if (state) drawHud(ctx, state);
}

function drawOver(ctx, state, time) {
  drawField(ctx, state, time);
  ctx.fillStyle = 'rgba(4,6,16,0.62)';
  ctx.fillRect(0, HUD_HEIGHT, VIEW.width, VIEW.height - HUD_HEIGHT);
  const cardX = VIEW.width / 2 - 300; const cardY = 168;
  ctx.fillStyle = 'rgba(10,16,38,0.95)';
  ctx.strokeStyle = '#ff5470';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(cardX, cardY, 600, 380, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5470';
  ctx.font = 'bold 46px monospace';
  ctx.fillText('GAME OVER', VIEW.width / 2, cardY + 66);
  ctx.fillStyle = '#e8fbff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`FINAL SCORE ${state.score}`, VIEW.width / 2, cardY + 128);
  ctx.font = '21px monospace';
  ctx.fillStyle = '#a9c8ff';
  ctx.fillText(`Waves survived   ${state.wave}`, VIEW.width / 2, cardY + 188);
  ctx.fillText(`Shards shattered ${state.kills}`, VIEW.width / 2, cardY + 228);
  ctx.fillText(`Best chain       x${state.bestChain}`, VIEW.width / 2, cardY + 268);
  ctx.fillText(`Grazes           ${state.grazes}`, VIEW.width / 2, cardY + 308);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, cardY + 352);
  drawHud(ctx, state);
}

export function drawFrame(ctx, state, screen, time) {
  const shakeX = state && state.shake > 0 ? Math.sin(time * 91) * state.shake : 0;
  const shakeY = state && state.shake > 0 ? Math.cos(time * 113) * state.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  else if (screen === SCREEN_OVER) drawOver(ctx, state, time);
  else {
    drawField(ctx, state, time);
    drawHud(ctx, state);
  }
  ctx.restore();
}
