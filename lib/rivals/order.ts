// Order in which a card shows its explanations. The model lists them in its own order, and people tend to pick the first option
// they read (an order or anchoring effect). Shuffling breaks the link between "listed first" and "most likely", so a founder's pick
// says something about the evidence rather than about the list. The order is derived from the change id: stable across renders and
// reloads, different from card to card.

/** FNV-1a hash of a string, as an unsigned 32-bit seed. */
function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32: a tiny, well-mixed PRNG; enough for shuffling a handful of items. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A permutation of 0..n-1 (Fisher–Yates), deterministic for a given key. */
export function shuffledOrder(n: number, key: string): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  const r = rng(seedOf(key));
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}
