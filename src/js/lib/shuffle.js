import { defaultRng, randomInt } from './random.js';

/**
 * Partial Fisher–Yates shuffle.
 *
 * Walks the list once; at each position, with probability `randomness`,
 * swaps it with a random later item.
 *   randomness = 0 → order unchanged
 *   randomness = 1 → a true uniform shuffle
 * In between, the list is "partly scrambled": items tend to stay near home.
 * Returns a new array; the input is not modified.
 */
export function partialShuffle(items, randomness, rng = defaultRng) {
    const out = items.slice();
    for (let i = 0; i < out.length - 1; i++) {
        if (rng() < randomness) {
            const j = i + randomInt(out.length - i, rng);
            [out[i], out[j]] = [out[j], out[i]];
        }
    }
    return out;
}

/**
 * For weighted candidates ({ value, source, w }): the value with the highest
 * total weight, credited to the source that contributed most to it.
 * On a tie, the value seen last wins.
 */
export function mostCommonWeighted(candidates) {
    const totals = new Map();
    let best = null;
    let bestTotal = -1;
    for (const c of candidates) {
        let t = totals.get(c.value);
        if (!t) totals.set(c.value, (t = { total: 0, bySource: new Map() }));
        t.total += c.w;
        t.bySource.set(c.source, (t.bySource.get(c.source) || 0) + c.w);
        if (t.total >= bestTotal) {
            best = c.value;
            bestTotal = t.total;
        }
    }
    let source = null;
    let sourceTotal = -1;
    for (const [s, w] of totals.get(best).bySource) {
        if (w > sourceTotal) {
            source = s;
            sourceTotal = w;
        }
    }
    return { value: best, source };
}

/**
 * Most frequent value in a list. On a tie, the value seen last wins.
 * Single pass, does not mutate the input.
 */
export function mostCommon(values) {
    const counts = new Map();
    let best = values[0];
    let bestCount = 0;
    for (const v of values) {
        const c = (counts.get(v) || 0) + 1;
        counts.set(v, c);
        if (c >= bestCount) {
            best = v;
            bestCount = c;
        }
    }
    return best;
}
