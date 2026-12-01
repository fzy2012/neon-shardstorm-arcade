// Wave director: turns a wave number into a spawn queue. Budgets grow each
// wave, new foe kinds unlock in a readable order, and every fifth wave is
// a Warden boss with a small escort instead of a normal queue.

import { BOSS, FOE_TYPES, VIEW, WAVE } from './config.js';
import { makeBoss, makeCarrier, makeDart, makeLancer, makeOrbiter, makeWeaver } from './enemies.js';
import { randomRange } from './random.js';

function unlockedKinds(wave) {
  const kinds = ['dart', 'weaver'];
  if (wave >= 2) kinds.push('orbiter');
  if (wave >= 3) kinds.push('lancer');
  if (wave >= 4) kinds.push('carrier');
  return kinds;
}

function kindCost(kind) {
  return { dart: 1, weaver: 1, orbiter: 2, lancer: 2, carrier: 3 }[kind];
}

function makeKind(world, kind, x, y) {
  if (kind === 'weaver') return makeWeaver(world, x, y);
  if (kind === 'orbiter') return makeOrbiter(world, x, y);
  if (kind === 'lancer') return makeLancer(world, x, y);
  if (kind === 'carrier') return makeCarrier(world, x, y);
  return makeDart(world, x, y);
}

function spawnPoint(world, kind) {
  const margin = 60;
  const x = randomRange(world.nextRandom, margin, VIEW.width - margin);
  if (kind === 'dart' && world.nextRandom() < 0.4) {
    const fromLeft = world.nextRandom() < 0.5;
    return { x: fromLeft ? -24 : VIEW.width + 24, y: randomRange(world.nextRandom, 90, 320) };
  }
  return { x, y: -30 };
}

export function buildWave(world, wave) {
  const state = world.state;
  state.bossWave = wave % BOSS.everyWaves === 0;
  state.spawnQueue = [];
  state.waveTime = 0;
  if (state.bossWave) {
    state.spawnQueue.push({ kind: 'warden', delay: 0.6 });
    const escorts = 2 + Math.floor(wave / BOSS.everyWaves);
    for (let i = 0; i < escorts; i += 1) {
      state.spawnQueue.push({ kind: 'dart', delay: 2 + i * 1.6 });
    }
    return;
  }
  let budget = WAVE.baseBudget + wave * WAVE.budgetPerWave;
  const kinds = unlockedKinds(wave);
  let delay = 0.3;
  while (budget > 0) {
    const affordable = kinds.filter((k) => kindCost(k) <= budget);
    if (affordable.length === 0) break;
    const kind = affordable[Math.floor(world.nextRandom() * affordable.length)];
    budget -= kindCost(kind);
    state.spawnQueue.push({ kind, delay });
    delay += WAVE.spawnGap * randomRange(world.nextRandom, 0.55, 1.25);
  }
}

export function updateSpawner(world, dt) {
  const state = world.state;
  state.waveTime += dt;
  while (state.spawnQueue.length > 0 && state.spawnQueue[0].delay <= state.waveTime) {
    const item = state.spawnQueue.shift();
    if (item.kind === 'warden') {
      world.spawnFoe(makeBoss(world, state.wave));
    } else {
      const point = spawnPoint(world, item.kind);
      world.spawnFoe(makeKind(world, item.kind, point.x, point.y));
    }
  }
}

export function waveCleared(world) {
  const state = world.state;
  return state.spawnQueue.length === 0 && state.foes.length === 0 && !state.gameOver;
}

export function foeCountLabel(world) {
  return world.state.foes.length + world.state.spawnQueue.length;
}

export { FOE_TYPES };
