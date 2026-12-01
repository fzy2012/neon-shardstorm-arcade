// Particle bursts and floating score text: the juice that makes a kill
// feel like a kill. Everything is pooled in plain arrays on the world.

import { randomRange } from './random.js';

export function burst(world, x, y, color, count, speed) {
  const fx = world.state.effects;
  for (let i = 0; i < count; i += 1) {
    const angle = world.nextRandom() * Math.PI * 2;
    const velocity = randomRange(world.nextRandom, speed * 0.25, speed);
    fx.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: randomRange(world.nextRandom, 0.25, 0.7),
      age: 0,
      size: randomRange(world.nextRandom, 1.6, 3.6),
      color,
    });
  }
}

export function ringBurst(world, x, y, color) {
  const fx = world.state.effects;
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2;
    fx.particles.push({
      x, y,
      vx: Math.cos(angle) * 260,
      vy: Math.sin(angle) * 260,
      life: 0.45, age: 0, size: 2.6, color,
    });
  }
}

export function floatText(world, x, y, text, color) {
  world.state.effects.texts.push({ x, y, text, color, age: 0, life: 0.9 });
}

export function updateEffects(world, dt) {
  const fx = world.state.effects;
  for (const p of fx.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.4 * dt;
    p.vy *= 1 - 2.4 * dt;
  }
  fx.particles = fx.particles.filter((p) => p.age < p.life);
  for (const t of fx.texts) {
    t.age += dt;
    t.y -= 42 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.age < t.life);
  world.state.shake = Math.max(0, world.state.shake - 30 * dt);
}

export function addShake(world, amount) {
  world.state.shake = Math.min(16, world.state.shake + amount);
}
