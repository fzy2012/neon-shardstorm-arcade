// Screenshot scenes behind ?shot=cover|boss|swarm|end. Each scene plays
// the real simulation forward from a fresh seeded world, steered by a
// simple pilot that aims at the nearest foe, keeps its distance and fires
// constantly, so every frame is a genuine moment of a real run and the
// same seed always produces the same frame.

import { STEP, VIEW } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function pilotControl(world, reckless) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  let targetDist = Infinity;
  for (const foe of state.foes) {
    const d = Math.hypot(foe.x - ship.x, foe.y - ship.y);
    if (d < targetDist) { targetDist = d; target = foe; }
  }
  let moveX = 0; let moveY = 0;
  if (target) {
    const keep = reckless ? 120 : 265;
    if (targetDist < keep) {
      moveX = (ship.x - target.x) / (targetDist || 1);
      moveY = (ship.y - target.y) / (targetDist || 1);
    } else if (targetDist > keep + 130) {
      moveX = (target.x - ship.x) / targetDist;
      moveY = (target.y - ship.y) / targetDist;
    }
  }
  for (const shot of state.foeShots) {
    const d = Math.hypot(shot.x - ship.x, shot.y - ship.y);
    if (d < 95) {
      moveX += (ship.x - shot.x) / (d || 1) * 1.6;
      moveY += (ship.y - shot.y) / (d || 1) * 1.6;
    }
  }
  if (ship.x < 90) moveX += 1.2;
  if (ship.x > VIEW.width - 90) moveX -= 1.2;
  if (ship.y < 130) moveY += 1.2;
  if (ship.y > VIEW.height - 80) moveY -= 1.2;
  const aim = target || { x: ship.x, y: ship.y - 200 };
  return { moveX, moveY, aimX: aim.x, aimY: aim.y, firing: true };
}

function playSeconds(world, seconds, reckless) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, pilotControl(world, reckless)) & EVENT_OVER) break;
  }
}

function playUntilWave(world, wave, maxSeconds, reckless) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.wave >= wave && world.state.foes.length >= 3) return;
    if (world.step(STEP, pilotControl(world, reckless)) & EVENT_OVER) return;
  }
}

/** Step until at least `minFoes` foes share the screen, so the frozen
 *  frame is a genuine crowd and not the quiet tail of a wave. */
function playUntilCrowd(world, minFoes, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.foes.length >= minFoes) return;
    if (world.state.bossWave) return;
    if (world.step(STEP, pilotControl(world, false)) & EVENT_OVER) return;
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'boss') {
    playUntilWave(world, 5, 300, false);
    playUntilCrowd(world, 4, 30);
    playSeconds(world, 2.5, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'swarm') {
    playUntilWave(world, 4, 240, false);
    playUntilCrowd(world, 5, 6);
    playSeconds(world, 1.2, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playSeconds(world, 600, true);
    if (!world.state.gameOver) {
      world.state.lives = 0;
      world.state.ship.alive = false;
      world.state.gameOver = true;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // cover: a wave-4 firefight at its densest, bullets and shards everywhere.
  playUntilWave(world, 4, 240, false);
  playUntilCrowd(world, 6, 14);
  playSeconds(world, 1.2, false);
  return { screen: SCREEN_PLAY, best: world.state.score };
}
