// random.js — the match's only source of chance: a small seeded generator.
// The seed is fixed per match, so the same inputs always play the same way, and
// nothing in the game reads Math.random or the wall clock to vary.

/** A mulberry32 generator: fast, small, and good enough for AI jitter. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from the generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array, uniformly, from the generator. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** A whole number in [min, max] from the generator. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Clamp a value into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between a and b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
