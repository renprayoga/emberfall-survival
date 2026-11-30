// Seeded chance for the valley: one number in, the same valley out.
// mulberry32 — small, fast, and good enough that a seed alone can grow
// every tree, rock and wolf the screenshots stage from.

export function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    const first = Math.imul(state ^ (state >>> 15), 1 | state);
    const second = Math.imul(first ^ (first >>> 7), 61 | first);
    const mixed = (first + second) ^ first;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// A value between low and high, drawn from the given generator.
export function range(rng, low, high) {
  return low + rng() * (high - low);
}

// One member of the list, picked uniformly.
export function pick(rng, options) {
  return options[Math.floor(rng() * options.length)];
}
