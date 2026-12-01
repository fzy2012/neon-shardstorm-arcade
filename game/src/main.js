// SHARDSTORM entry point: wires the canvas, input and world together,
// runs the fixed-step simulation, and handles the title / play / game-over
// flow. A ?shot=<scene>&seed=<n> URL freezes one staged frame instead, so
// screenshots are real renders of the running game.

import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createWorld, EVENT_OVER } from './world.js';
import { drawFrame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) >>> 0;
const world = createWorld(seed);
const input = createInput(canvas);
const status = document.getElementById('status');

let screen = SCREEN_TITLE;
let best = 0;
let accumulator = 0;
let lastTime = performance.now();

if (params.has('shot')) {
  const staged = stageShot(params.get('shot'), world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  drawFrame(ctx, world.state, screen, world.state.elapsed);
  if (status) status.textContent = `SHARDSTORM screenshot scene ${params.get('shot')}, score ${world.state.score}`;
} else {
  requestAnimationFrame(frame);
}

function currentControl() {
  return {
    moveX: input.moveX(),
    moveY: input.moveY(),
    aimX: input.mouseX,
    aimY: input.mouseY,
    firing: input.firing(),
  };
}

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - lastTime) / 1000;
  lastTime = now;
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed;

  if (screen !== SCREEN_PLAY) {
    if (input.takeStart()) {
      unlockAudio();
      world.reset();
      screen = SCREEN_PLAY;
      accumulator = 0;
    }
  } else {
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const event = world.step(STEP, currentControl());
      if (event & EVENT_OVER) {
        screen = SCREEN_OVER;
        best = Math.max(best, world.state.score);
        break;
      }
    }
  }
  if (screen === SCREEN_TITLE) accumulator = 0;
  drawFrame(ctx, world.state, screen, now / 1000);
  if (status) {
    status.textContent = screen === SCREEN_PLAY
      ? `SHARDSTORM wave ${world.state.wave}, score ${world.state.score}, lives ${world.state.lives}`
      : `SHARDSTORM ${screen}, best score ${best}`;
  }
}
