// SHARDSTORM world: the whole simulation in fixed steps. The ship flies
// with twin-stick controls, shard foes arrive in waves, kills feed a chain
// multiplier that decays, near misses ("graze") feed it faster, and downed
// foes sometimes drop power cores. This file knows the rules; render.js
// only draws what is here.

import { BOSS, CHAIN, DROP_CHANCE, FOE_TYPES, HUD_HEIGHT, POWER_KINDS, SHIP, VIEW, WAVE } from './config.js';
import { createRandom, randomRange } from './random.js';
import { updateFoe, updateShooter } from './enemies.js';
import { buildWave, updateSpawner, waveCleared } from './waves.js';
import { addShake, burst, floatText, ringBurst, updateEffects } from './particles.js';
import { playExplosion, playGraze, playHurt, playPickup, playShoot, playWaveClear } from './audio.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;

export function createWorld(seed) {
  const world = {
    nextRandom: createRandom(seed),
    state: null,
  };

  world.reset = () => {
    world.nextRandom = createRandom(seed);
    world.state = {
      ship: {
        x: VIEW.width / 2, y: VIEW.height - 150, vx: 0, vy: 0,
        aimX: 0, aimY: -1, fireTimer: 0, shieldTimer: 0,
        rapidTimer: 0, spreadTimer: 0, alive: true, respawnTimer: 0,
      },
      shots: [], foeShots: [], foes: [], drops: [],
      effects: { particles: [], texts: [] },
      score: 0, lives: SHIP.lives, wave: 0,
      chain: 1, chainTimer: 0, chainProgress: 0,
      kills: 0, grazes: 0, bestChain: 1,
      elapsed: 0, waveTime: 0, spawnQueue: [], bossWave: false,
      intermission: 0.8, gameOver: false, overTimer: 0,
      shake: 0, started: false,
    };
    beginWave(world, 1);
  };

  world.foeSpeedScale = () => 1 + (world.state.wave - 1) * 0.045;

  world.spawnFoe = (foe) => {
    world.state.foes.push(foe);
  };

  world.spawnFoeShot = (foe, targetX, targetY, speed) => {
    const dx = targetX - foe.x; const dy = targetY - foe.y;
    const len = Math.hypot(dx, dy) || 1;
    world.spawnFoeShotAt(foe, dx / len, dy / len, speed);
  };

  world.spawnFoeShotAt = (foe, dirX, dirY, speed) => {
    world.state.foeShots.push({
      x: foe.x + dirX * (foe.radius + 4), y: foe.y + dirY * (foe.radius + 4),
      vx: dirX * speed, vy: dirY * speed, radius: 5, grazed: false,
    });
  };

  world.step = (dt, control) => stepWorld(world, dt, control);
  world.reset();
  return world;
}

function beginWave(world, wave) {
  const state = world.state;
  state.wave = wave;
  state.intermission = 0;
  buildWave(world, wave);
  floatText(world, VIEW.width / 2, 210, state.bossWave ? 'WARDEN INBOUND' : `WAVE ${wave}`,
    state.bossWave ? '#ff3860' : '#59f2ff');
}

function chainMultiplier(state) {
  return Math.min(CHAIN.maxTier, 1 + Math.floor(state.chainProgress));
}

function gainChain(world, amount) {
  const state = world.state;
  state.chainProgress = Math.min(CHAIN.maxTier - 1, state.chainProgress + amount);
  state.chainTimer = CHAIN.windowSeconds;
  state.chain = chainMultiplier(state);
  state.bestChain = Math.max(state.bestChain, state.chain);
}

function addScore(world, base, x, y) {
  const state = world.state;
  const gained = base * state.chain;
  state.score += gained;
  floatText(world, x, y - 18, `+${gained}`, '#e8fbff');
}

function fireShip(world, dt, control) {
  const state = world.state;
  const ship = state.ship;
  ship.fireTimer -= dt;
  const interval = ship.rapidTimer > 0 ? SHIP.fireInterval * 0.45 : SHIP.fireInterval;
  if (!control.firing || ship.fireTimer > 0) return;
  ship.fireTimer = interval;
  const angles = ship.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
  for (const offset of angles) {
    const cos = Math.cos(offset); const sin = Math.sin(offset);
    const dirX = ship.aimX * cos - ship.aimY * sin;
    const dirY = ship.aimX * sin + ship.aimY * cos;
    state.shots.push({
      x: ship.x + dirX * (SHIP.radius + 6), y: ship.y + dirY * (SHIP.radius + 6),
      vx: dirX * SHIP.bulletSpeed, vy: dirY * SHIP.bulletSpeed,
      radius: SHIP.bulletRadius,
    });
  }
  playShoot();
}

function moveShip(world, dt, control) {
  const ship = world.state.ship;
  const length = Math.hypot(control.moveX, control.moveY) || 1;
  const targetX = (control.moveX / length) * SHIP.speed * (control.moveX || control.moveY ? 1 : 0);
  const targetY = (control.moveY / length) * SHIP.speed * (control.moveX || control.moveY ? 1 : 0);
  const blend = Math.min(1, SHIP.accel * dt / SHIP.speed);
  ship.vx += (targetX - ship.vx) * blend;
  ship.vy += (targetY - ship.vy) * blend;
  if (!control.moveX && !control.moveY) {
    ship.vx *= Math.max(0, 1 - SHIP.friction * dt);
    ship.vy *= Math.max(0, 1 - SHIP.friction * dt);
  }
  ship.x = Math.min(VIEW.width - SHIP.radius, Math.max(SHIP.radius, ship.x + ship.vx * dt));
  ship.y = Math.min(VIEW.height - SHIP.radius, Math.max(HUD_HEIGHT + SHIP.radius, ship.y + ship.vy * dt));
  const aimDx = control.aimX - ship.x; const aimDy = control.aimY - ship.y;
  const aimLen = Math.hypot(aimDx, aimDy);
  if (aimLen > 4) {
    ship.aimX = aimDx / aimLen;
    ship.aimY = aimDy / aimLen;
  }
  ship.shieldTimer = Math.max(0, ship.shieldTimer - dt);
  ship.rapidTimer = Math.max(0, ship.rapidTimer - dt);
  ship.spreadTimer = Math.max(0, ship.spreadTimer - dt);
}

function killFoe(world, foe) {
  const state = world.state;
  state.kills += 1;
  addScore(world, foe.score, foe.x, foe.y);
  gainChain(world, foe.boss ? 1.2 : 0.22);
  burst(world, foe.x, foe.y, foe.color, foe.boss ? 60 : 14, foe.boss ? 340 : 210);
  if (foe.boss) ringBurst(world, foe.x, foe.y, '#ffffff');
  addShake(world, foe.boss ? 13 : 3.5);
  playExplosion(foe.boss);
  maybeDrop(world, foe);
}

function maybeDrop(world, foe) {
  const state = world.state;
  const roll = world.nextRandom();
  const chance = foe.boss ? 1 : DROP_CHANCE;
  if (roll > chance) return;
  const kinds = foe.boss ? ['life', 'spread', 'shield'] : ['rapid', 'spread', 'shield', 'bomb', 'life'];
  const weights = foe.boss ? [1, 1, 1] : [3, 3, 2, 1.4, 0.5];
  let pick = world.nextRandom() * weights.reduce((a, b) => a + b, 0);
  let kind = kinds[0];
  for (let i = 0; i < kinds.length; i += 1) {
    pick -= weights[i];
    if (pick <= 0) { kind = kinds[i]; break; }
  }
  state.drops.push({ x: foe.x, y: foe.y, vy: 68, kind, age: 0, radius: 13 });
}

function applyDrop(world, drop) {
  const state = world.state;
  const ship = state.ship;
  const spec = POWER_KINDS[drop.kind];
  if (drop.kind === 'rapid') ship.rapidTimer = spec.seconds;
  else if (drop.kind === 'spread') ship.spreadTimer = spec.seconds;
  else if (drop.kind === 'shield') ship.shieldTimer = 6;
  else if (drop.kind === 'life') state.lives = Math.min(5, state.lives + 1);
  else if (drop.kind === 'bomb') {
    for (const foe of [...state.foes]) {
      foe.hp -= 4;
      foe.flash = 1;
      if (foe.hp <= 0) killFoe(world, foe);
    }
    state.foes = state.foes.filter((f) => f.hp > 0);
    state.foeShots = [];
    ringBurst(world, ship.x, ship.y, '#ff9a3d');
    addShake(world, 10);
  }
  state.score += 50;
  floatText(world, ship.x, ship.y - 30, drop.kind === 'life' ? '+1 LIFE' : `${drop.kind.toUpperCase()}!`, spec.color);
  playPickup();
}

function hurtShip(world) {
  const state = world.state;
  const ship = state.ship;
  if (ship.shieldTimer > 0 || !ship.alive) return;
  state.lives -= 1;
  state.chainProgress = 0;
  state.chain = 1;
  state.chainTimer = 0;
  burst(world, ship.x, ship.y, '#59f2ff', 30, 280);
  addShake(world, 12);
  playHurt();
  if (state.lives <= 0) {
    ship.alive = false;
    state.gameOver = true;
    state.overTimer = 0;
  } else {
    ship.shieldTimer = SHIP.respawnShield;
    ship.x = VIEW.width / 2;
    ship.y = VIEW.height - 150;
    ship.vx = 0; ship.vy = 0;
    state.foeShots = state.foeShots.filter((s) => Math.hypot(s.x - ship.x, s.y - ship.y) > 130);
  }
}

function stepWorld(world, dt, control) {
  const state = world.state;
  state.elapsed += dt;
  if (state.gameOver) {
    state.overTimer += dt;
    updateEffects(world, dt);
    return EVENT_OVER;
  }
  state.started = true;
  moveShip(world, dt, control);
  fireShip(world, dt, control);
  updateSpawner(world, dt);

  for (const foe of state.foes) {
    updateFoe(world, foe, dt);
    updateShooter(world, foe, dt);
  }
  for (const shot of state.shots) { shot.x += shot.vx * dt; shot.y += shot.vy * dt; }
  for (const shot of state.foeShots) { shot.x += shot.vx * dt; shot.y += shot.vy * dt; }
  for (const drop of state.drops) { drop.y += drop.vy * dt; drop.age += dt; }

  resolveHits(world);
  resolveGraze(world);
  cleanup(world);
  updateEffects(world, dt);

  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) {
      state.chainProgress = Math.max(0, state.chainProgress - 1);
      state.chain = chainMultiplier(state);
      if (state.chainProgress > 0) state.chainTimer = CHAIN.windowSeconds * 0.6;
    }
  }

  if (waveCleared(world)) {
    if (state.intermission <= 0) state.intermission = WAVE.intermission;
    state.intermission -= dt;
    if (state.intermission <= 0) {
      state.score += 100 * state.wave;
      playWaveClear();
      beginWave(world, state.wave + 1);
    }
  }
  return EVENT_NONE;
}

function resolveHits(world) {
  const state = world.state;
  const ship = state.ship;
  for (const shot of state.shots) {
    if (shot.dead) continue;
    for (const foe of state.foes) {
      if (foe.hp <= 0) continue;
      if (Math.hypot(shot.x - foe.x, shot.y - foe.y) < shot.radius + foe.radius) {
        shot.dead = true;
        foe.hp -= 1;
        foe.flash = 1;
        burst(world, shot.x, shot.y, foe.color, 3, 120);
        if (foe.hp <= 0) killFoe(world, foe);
        break;
      }
    }
  }
  state.foes = state.foes.filter((f) => f.hp > 0);
  if (!ship.alive) return;
  for (const foe of state.foes) {
    if (Math.hypot(ship.x - foe.x, ship.y - foe.y) < SHIP.radius + foe.radius - 4) {
      foe.hp = 0;
      burst(world, foe.x, foe.y, foe.color, 16, 230);
      hurtShip(world);
    }
  }
  state.foes = state.foes.filter((f) => f.hp > 0);
  for (const shot of state.foeShots) {
    if (!shot.dead && Math.hypot(ship.x - shot.x, ship.y - shot.y) < SHIP.radius + shot.radius - 3) {
      shot.dead = true;
      hurtShip(world);
      if (!ship.alive) break;
    }
  }
  for (const drop of state.drops) {
    if (!drop.dead && Math.hypot(ship.x - drop.x, ship.y - drop.y) < SHIP.radius + drop.radius + 4) {
      drop.dead = true;
      applyDrop(world, drop);
    }
  }
}

function resolveGraze(world) {
  const state = world.state;
  const ship = state.ship;
  if (!ship.alive) return;
  for (const shot of state.foeShots) {
    if (shot.grazed || shot.dead) continue;
    const dist = Math.hypot(ship.x - shot.x, ship.y - shot.y);
    if (dist < SHIP.grazeRadius && dist > SHIP.radius + shot.radius) {
      shot.grazed = true;
      state.grazes += 1;
      state.score += CHAIN.grazeScore * state.chain;
      gainChain(world, CHAIN.grazeChainGain);
      floatText(world, ship.x + 20, ship.y - 16, 'GRAZE', '#8affff');
      playGraze();
    }
  }
  for (const foe of state.foes) {
    if (foe.grazed) continue;
    const dist = Math.hypot(ship.x - foe.x, ship.y - foe.y);
    if (dist < SHIP.grazeRadius + foe.radius && dist > SHIP.radius + foe.radius) {
      foe.grazed = true;
      state.grazes += 1;
      gainChain(world, 0.2);
    }
  }
}

function cleanup(world) {
  const state = world.state;
  const out = (e, m) => e.x < -m || e.x > VIEW.width + m || e.y < -m || e.y > VIEW.height + m;
  state.shots = state.shots.filter((s) => !s.dead && !out(s, 60));
  state.foeShots = state.foeShots.filter((s) => !s.dead && !out(s, 60));
  state.drops = state.drops.filter((d) => !d.dead && d.y < VIEW.height + 30);
  state.foes = state.foes.filter((f) => {
    if (f.boss) return true;
    if (f.kind === 'dart' || f.kind === 'lancer') return !out(f, 90);
    return f.y < VIEW.height + 70;
  });
}

export { BOSS, FOE_TYPES };
