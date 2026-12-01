// A tiny seeded random source: the same seed always replays the same run,
// which is what makes the screenshot scenes deterministic.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function randomRange(nextRandom, low, high) {
  return low + nextRandom() * (high - low);
}

export function randomPick(nextRandom, list) {
  return list[Math.floor(nextRandom() * list.length) % list.length];
}
