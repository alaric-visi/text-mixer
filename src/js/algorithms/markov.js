import { defaultRng, pickWeighted } from '../lib/random.js';
import { getWords, wordJoiner } from '../lib/text.js';
import { mostCommonWeighted } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';

/**
 * Word-level Markov chain ("Words").
 * One model is built from all sources; each source's influence is set by its
 * weight, independent of its length.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ n?: number, length?: number, randomness?: number }} options
 *   n          – memory (chain order), in words; 1–4 is useful, higher just copies the source
 *   length     – output length in words (exact)
 *   randomness – 0..1; chance of a weighted-random follower instead of the most likely one
 * @returns {{ text: string, marks: object[] }}
 */
export function markovChain(sources, { n = 2, length = 60, randomness = 0.6 } = {}, rng = defaultRng) {
    const table = new Map();
    const keys = [];

    sources.forEach((s, source) => {
        const words = getWords(s.text);
        if (words.length <= n) return;
        const w = s.weight / (words.length - n);
        for (let i = 0; i <= words.length - n; i++) {
            const key = words.slice(i, i + n).join(' ');
            if (!table.has(key)) table.set(key, []);
            if (i + n < words.length) table.get(key).push({ value: words[i + n], source, w });
            keys.push({ key, source, w });
        }
    });

    if (keys.length === 0) {
        const words = sources.flatMap((s, source) => getWords(s.text).map((text) => ({ text, source })));
        return new ResultBuilder().addTokens(words, wordJoiner(sources.map((s) => s.text))).result();
    }

    // Prefer starting (and restarting) on a capitalised word, so output reads like sentences.
    const capitalised = keys.filter((k) => /^[A-Z“"'‘(]/.test(k.key));
    const restart = capitalised.length ? capitalised : keys;
    const startTokens = (k) => k.key.split(' ').map((text) => ({ text, source: k.source }));

    let out = startTokens(pickWeighted(restart, (k) => k.w, rng));
    while (out.length < length) {
        const context = out
            .slice(-n)
            .map((t) => t.text)
            .join(' ');
        const candidates = table.get(context);
        if (!candidates || candidates.length === 0) {
            out = out.concat(startTokens(pickWeighted(restart, (k) => k.w, rng)));
            continue;
        }
        const c = rng() < randomness ? pickWeighted(candidates, (x) => x.w, rng) : mostCommonWeighted(candidates);
        out.push({ text: c.value, source: c.source });
    }
    return new ResultBuilder().addTokens(out.slice(0, length), wordJoiner(sources.map((s) => s.text))).result();
}
