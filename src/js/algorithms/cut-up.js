import { defaultRng, randomInt } from '../lib/random.js';
import { getWords, wordJoiner } from '../lib/text.js';
import { partialShuffle } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';

/**
 * Cut-up (after Brion Gysin and William S. Burroughs).
 *
 * Cuts each source into scraps of about `size` words (each cut lands one word
 * either side of `size`, like scissors), shuffles all the scraps together, and
 * sets them two to a line. Every word is kept exactly once.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ size?: number, randomness?: number }} options
 *   size       – typical scrap length in words
 *   randomness – 0..1; how far the scraps are scattered
 */
export function cutUp(sources, { size = 4, randomness = 0.8 } = {}, rng = defaultRng) {
    const scraps = [];
    sources.forEach((s, source) => {
        const words = getWords(s.text);
        let i = 0;
        while (i < words.length) {
            const len = Math.max(1, size - 1 + randomInt(3, rng));
            scraps.push(words.slice(i, i + len).map((text) => ({ text, source })));
            i += len;
        }
    });
    if (scraps.length === 0) return { text: '', marks: [] };

    const shuffled = partialShuffle(scraps, randomness, rng);
    const joiner = wordJoiner(sources.map((s) => s.text));
    const b = new ResultBuilder();
    for (let j = 0; j < shuffled.length; j += 2) {
        if (j > 0) b.add('\n');
        b.addTokens(shuffled.slice(j, j + 2).flat(), joiner);
    }
    return b.result();
}
