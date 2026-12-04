// random.js — a small seeded random number generator so the star chart,
// the nebulae and the deep-space sites are the same every visit for a
// given seed, and screenshot scenes can be reproduced exactly.

/** Mulberry32: a tiny deterministic PRNG seeded by one integer. */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded random function. */
export function randomInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Float in [min, max) from a seeded random function. */
export function randomRange(rand, min, max) {
  return min + rand() * (max - min);
}

/** Pick one element of an array from a seeded random function. */
export function randomPick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}
