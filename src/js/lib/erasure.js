import { defaultRng, randomInt } from './random.js';
import { segmentRanges } from './segments.js';
import { wordSpansOf, wordJoiner } from './text.js';

/**
 * Blackout / erasure poetry: keep a few words of a page and black out the rest.
 *
 * A result's blackout is stored as `kept`: one array per segment (line or
 * sentence, see segments.js) of the indices of the words that stay visible.
 * `kept: null` means no blackout.
 */

/** Words in a piece of text, with their positions: [{ text, start, end }]. */
export const wordSpans = wordSpansOf;

/** Words per segment of a result's text. */
export function segmentWordCounts(text) {
    const { ranges } = segmentRanges(text);
    return ranges.map((r) => wordSpans(text.slice(r.start, r.end)).length);
}

export const keepAll = (counts) => counts.map((n) => Array.from({ length: n }, (_, i) => i));
export const keepNone = (counts) => counts.map(() => []);

/**
 * Suggest words to keep: about `keep` (0..1) of all words, chosen as short
 * runs of 1 to `maxRun` neighbouring words within a line, so the kept words
 * can read as phrases.
 *
 * @param {number[]} counts words per segment
 * @returns {number[][]} kept word indices per segment
 */
export function suggestKept(counts, { keep = 0.15, maxRun = 3 } = {}, rng = defaultRng) {
    const flat = counts.flatMap((n, seg) => Array.from({ length: n }, (_, w) => [seg, w]));
    const total = flat.length;
    if (total === 0) return keepNone(counts);
    const target = Math.max(1, Math.round(total * keep));
    const chosen = new Set();
    for (let tries = 0; chosen.size < target && tries < total * 6; tries++) {
        const start = randomInt(total, rng);
        const run = 1 + randomInt(Math.max(1, maxRun), rng);
        for (let j = 0; j < run && chosen.size < target; j++) {
            const i = start + j;
            if (i >= total || flat[i][0] !== flat[start][0]) break; // stay within the line
            chosen.add(i);
        }
    }
    const kept = keepNone(counts);
    for (const i of [...chosen].sort((a, b) => a - b)) kept[flat[i][0]].push(flat[i][1]);
    return kept;
}

/** Flip one word between kept and covered. Returns a new `kept`. */
export function toggleKept(kept, seg, word) {
    return kept.map((ws, i) => {
        if (i !== seg) return ws;
        return ws.includes(word) ? ws.filter((w) => w !== word) : [...ws, word].sort((a, b) => a - b);
    });
}

/**
 * The words left visible, as text: one line per segment that keeps anything.
 * Without a blackout, the full text.
 */
export function keptText(entry) {
    if (!entry.kept) return entry.text;
    const { ranges } = segmentRanges(entry.text);
    const joiner = wordJoiner(entry.text);
    return ranges
        .map((r, i) => {
            const keep = new Set(entry.kept[i] ?? []);
            return wordSpans(entry.text.slice(r.start, r.end))
                .filter((_, w) => keep.has(w))
                .map((w) => w.text)
                .join(joiner);
        })
        .filter(Boolean)
        .join('\n');
}

/** Counts of kept and total words, for the status line and exports. */
export function keptStats(entry) {
    const total = segmentWordCounts(entry.text).reduce((a, b) => a + b, 0);
    const kept = entry.kept ? entry.kept.reduce((a, ws) => a + ws.length, 0) : total;
    return { kept, total };
}
