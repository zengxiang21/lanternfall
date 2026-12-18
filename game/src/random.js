// Lanternfall: a tiny seeded random source, so a duel replayed from the same
// seed deals the same cards and the screenshot scenes stay reproducible.

/** mulberry32: a fast 32-bit PRNG returning a function of () -> [0, 1). */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates on a copy of `items`, drawn from `rng`. */
export function shuffled(items, rng) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const swap = out[i];
    out[i] = out[j];
    out[j] = swap;
  }
  return out;
}

/** Pick one item from `items` with `rng`, or null when the list is empty. */
export function pick(items, rng) {
  if (items.length === 0) return null;
  return items[Math.floor(rng() * items.length)];
}
