/**
 * Randomness helpers. Every algorithm takes an `rng` function (() => number in [0, 1))
 * so results can be made reproducible by passing a seeded generator.
 */

export const defaultRng = Math.random;

/** Integer in [0, max). */
export function randomInt(max, rng = defaultRng) {
    return Math.floor(rng() * max);
}

/** Random element of a non-empty array. */
export function pick(items, rng = defaultRng) {
    return items[randomInt(items.length, rng)];
}

/** Random element, chosen in proportion to weight(item). Falls back to uniform if all weights are 0. */
export function pickWeighted(items, weight, rng = defaultRng) {
    let total = 0;
    for (const item of items) total += Math.max(0, weight(item));
    if (total <= 0) return pick(items, rng);
    let r = rng() * total;
    for (const item of items) {
        r -= Math.max(0, weight(item));
        if (r < 0) return item;
    }
    return items[items.length - 1];
}

/**
 * Small, fast seeded PRNG (mulberry32). Used by the tests today and intended
 * for the "seed" feature in the roadmap.
 */
export function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
