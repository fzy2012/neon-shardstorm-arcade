// The five shard foes and the Warden boss: spawn shapes, movement patterns
// and firing patterns. Each kind reads differently on screen, so a player
// learns to prioritise the nearest threat at a glance.

import { BOSS, FOE_TYPES, VIEW } from './config.js';
import { randomRange } from './random.js';

let foeSequence = 1;

function baseFoe(world, kind, x, y) {
  const spec = FOE_TYPES[kind];
  return {
    id: foeSequence++, kind, boss: false,
    x, y, vx: 0, vy: 0,
    hp: spec.hp, maxHp: spec.hp,
    radius: spec.radius, score: spec.score, color: spec.color,
    age: 0, fireTimer: randomRange(world.nextRandom, 1.2, 2.6),
    seed: world.nextRandom() * Math.PI * 2, grazed: false, flash: 0,
  };
}

export function makeDart(world, x, y) {
  const foe = baseFoe(world, 'dart', x, y);
  const ship = world.state.ship;
  const dx = ship.x - x; const dy = ship.y - y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = FOE_TYPES.dart.speed * world.foeSpeedScale();
  foe.vx = (dx / len) * speed;
  foe.vy = (dy / len) * speed;
  return foe;
}

export function makeWeaver(world, x, y) {
  const foe = baseFoe(world, 'weaver', x, y);
  foe.vy = FOE_TYPES.weaver.speed * world.foeSpeedScale();
  return foe;
}

export function makeOrbiter(world, x, y) {
  const foe = baseFoe(world, 'orbiter', x, y);
  foe.anchorX = x;
  foe.anchorY = y;
  foe.orbitRadius = randomRange(world.nextRandom, 46, 92);
  foe.orbitSpeed = randomRange(world.nextRandom, 1.4, 2.3);
  return foe;
}

export function makeLancer(world, x, y) {
  const foe = baseFoe(world, 'lancer', x, y);
  foe.state = 'stalk';
  foe.stateTimer = randomRange(world.nextRandom, 1.1, 1.9);
  return foe;
}

export function makeCarrier(world, x, y) {
  const foe = baseFoe(world, 'carrier', x, y);
  foe.vy = FOE_TYPES.carrier.speed * world.foeSpeedScale();
  foe.spawnTimer = 2.6;
  return foe;
}

export function makeBoss(world, wave) {
  const tier = Math.max(1, Math.round(wave / BOSS.everyWaves));
  const hp = BOSS.hpPerWaveTier * tier + 30;
  return {
    id: foeSequence++, kind: 'warden', boss: true,
    x: VIEW.width / 2, y: 118, vx: 0, vy: 0,
    hp, maxHp: hp, radius: BOSS.radius, score: BOSS.score,
    color: BOSS.color, age: 0, fireTimer: 1.4,
    seed: world.nextRandom() * Math.PI * 2, grazed: false, flash: 0,
    phase: 1,
  };
}

export function updateFoe(world, foe, dt) {
  const ship = world.state.ship;
  foe.age += dt;
  foe.flash = Math.max(0, foe.flash - dt * 6);
  if (foe.kind === 'dart') {
    foe.x += foe.vx * dt;
    foe.y += foe.vy * dt;
  } else if (foe.kind === 'weaver') {
    foe.y += foe.vy * dt;
    foe.x += Math.sin(foe.age * 3.1 + foe.seed) * 130 * dt;
  } else if (foe.kind === 'orbiter') {
    foe.anchorY += 34 * dt;
    const a = foe.age * foe.orbitSpeed + foe.seed;
    foe.x = foe.anchorX + Math.cos(a) * foe.orbitRadius;
    foe.y = foe.anchorY + Math.sin(a) * foe.orbitRadius * 0.7;
  } else if (foe.kind === 'lancer') {
    updateLancer(world, foe, dt, ship);
  } else if (foe.kind === 'carrier') {
    foe.y += foe.vy * dt;
    foe.x += Math.sin(foe.age * 0.9 + foe.seed) * 26 * dt;
    foe.spawnTimer -= dt;
    if (foe.spawnTimer <= 0 && world.state.foes.length < 42) {
      foe.spawnTimer = 3.1;
      world.spawnFoe(makeDart(world, foe.x, foe.y + foe.radius));
    }
  } else if (foe.kind === 'warden') {
    updateBoss(world, foe, dt, ship);
  }
}

function updateLancer(world, foe, dt, ship) {
  foe.stateTimer -= dt;
  if (foe.state === 'stalk') {
    const dx = ship.x - foe.x; const dy = ship.y - foe.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = FOE_TYPES.lancer.speed * world.foeSpeedScale();
    foe.x += (dx / len) * speed * dt;
    foe.y += (dy / len) * speed * dt;
    if (foe.stateTimer <= 0) {
      foe.state = 'windup';
      foe.stateTimer = 0.42;
      foe.aimX = dx / len;
      foe.aimY = dy / len;
    }
  } else if (foe.state === 'windup') {
    if (foe.stateTimer <= 0) {
      foe.state = 'charge';
      foe.stateTimer = 0.55;
      foe.vx = foe.aimX * 430;
      foe.vy = foe.aimY * 430;
    }
  } else {
    foe.x += foe.vx * dt;
    foe.y += foe.vy * dt;
    if (foe.stateTimer <= 0) {
      foe.state = 'stalk';
      foe.stateTimer = randomRange(world.nextRandom, 1.0, 1.7);
    }
  }
}

function updateBoss(world, foe, dt, ship) {
  const frac = foe.hp / foe.maxHp;
  foe.phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  foe.x = VIEW.width / 2 + Math.sin(foe.age * 0.55) * 300;
  foe.y = 118 + Math.sin(foe.age * 1.3) * 26;
  foe.fireTimer -= dt;
  if (foe.fireTimer > 0) return;
  foe.fireTimer = foe.phase === 3 ? 0.62 : foe.phase === 2 ? 0.85 : 1.1;
  if (foe.phase === 1) {
    world.spawnFoeShot(foe, ship.x, ship.y, 215);
  } else if (foe.phase === 2) {
    for (const offset of [-0.28, 0, 0.28]) {
      world.spawnFoeShot(foe, ship.x + Math.sin(offset) * 160, ship.y, 235);
    }
  } else {
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + foe.age;
      world.spawnFoeShotAt(foe, Math.cos(a), Math.sin(a), 165);
    }
    world.spawnFoeShot(foe, ship.x, ship.y, 260);
  }
}

export function updateShooter(world, foe, dt) {
  if (foe.kind !== 'orbiter' && foe.kind !== 'weaver') return;
  const ship = world.state.ship;
  foe.fireTimer -= dt;
  if (foe.fireTimer <= 0) {
    foe.fireTimer = randomRange(world.nextRandom, 1.9, 3.1);
    world.spawnFoeShot(foe, ship.x, ship.y, foe.kind === 'orbiter' ? 205 : 180);
  }
}
