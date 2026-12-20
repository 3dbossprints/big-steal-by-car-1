// Small seeded RNG (mulberry32) so the city is the same on every visit.
export function makeRng(seed: number) {
  let a = seed >>> 0;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next: rnd,
    range: (lo: number, hi: number) => lo + (hi - lo) * rnd(),
    int: (lo: number, hi: number) => Math.floor(lo + (hi - lo + 1) * rnd()),
    pick: <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)],
    chance: (p: number) => rnd() < p,
  };
}

export type Rng = ReturnType<typeof makeRng>;
