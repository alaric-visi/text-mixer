import { defaultRng, pickWeighted } from '../lib/random.js';
import { mostCommonWeighted } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';
import { joinSources } from '../lib/sources.js';
import { graphemes, isSpaceless } from '../lib/text.js';

/**
 * Character n-gram generator ("Letters").
 * Builds one table of "n characters → the characters that followed them" from
 * all sources, then walks it. Each source's influence is set by its weight,
 * independent of its length: every source's transitions share `weight` between them.
 *
 * Works in user-perceived characters (graphemes), so an emoji or a letter with
 * its accents is never split in two.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ n?: number, length?: number, randomness?: number }} options
 *   n          – memory, in characters
 *   length     – output length in characters (exact)
 *   randomness – 0..1; chance of a weighted-random follower instead of the most likely one
 * @returns {{ text: string, marks: object[] }}
 */
export function charNgram(sources, { n = 4, length = 400, randomness = 0.6 } = {}, rng = defaultRng) {
    const table = new Map();
    const starts = [];
    const allKeys = [];
    const space = sources.every((s) => isSpaceless(s.text)) ? '' : ' ';

    sources.forEach((s, source) => {
        const g = graphemes(s.text);
        if (g.length <= n) return;
        const w = s.weight / (g.length - n);
        for (let i = 0; i <= g.length - n; i++) {
            const key = g.slice(i, i + n).join('');
            if (!table.has(key)) table.set(key, []);
            if (i + n < g.length) table.get(key).push({ value: g[i + n], source, w });
            // Contexts at the start of a word: used to start, and to restart after a dead end.
            if ((i === 0 || /\s/.test(g[i - 1])) && !/\s/.test(g[i])) starts.push({ key, keyChars: g.slice(i, i + n), source, w });
            allKeys.push({ key, keyChars: g.slice(i, i + n), source, w });
        }
    });

    if (allKeys.length === 0) return { text: joinSources(sources), marks: [] };
    const restart = starts.length ? starts : allKeys;

    const b = new ResultBuilder();
    const tail = []; // the last n graphemes written
    let count = 0;
    const write = (chars, source) => {
        for (const ch of chars) {
            if (count >= length) return;
            b.add(ch, source);
            tail.push(ch);
            if (tail.length > n) tail.shift();
            count++;
        }
    };

    const first = pickWeighted(restart, (k) => k.w, rng);
    write(first.keyChars, first.source);

    while (count < length) {
        const candidates = table.get(tail.join(''));
        if (!candidates || candidates.length === 0) {
            // Dead end (the end of a source): start a new word from somewhere else.
            if (space && !/\s/.test(tail[tail.length - 1] ?? ' ')) write([space], null);
            const next = pickWeighted(restart, (k) => k.w, rng);
            write(next.keyChars, next.source);
            continue;
        }
        const c = rng() < randomness ? pickWeighted(candidates, (x) => x.w, rng) : mostCommonWeighted(candidates);
        write([c.value], c.source);
    }
    return b.result();
}
