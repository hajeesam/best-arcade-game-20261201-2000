// STARFORGE — small seeded random source.
// One deterministic stream per run: the same seed replays the same waves,
// which is what makes the staging harness and the screenshots reproducible.
// Mulberry32, written from the algorithm's definition, not from a snippet.

export function makeRng(seed) {
  let s = seed >>> 0;
  return {
    // Next float in [0, 1).
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // Float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Pick one element of an array.
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    // Chance roll: true with probability p.
    chance(p) {
      return this.next() < p;
    },
  };
}
