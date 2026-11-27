import { defaultRng, randomInt } from '../lib/random.js';
import { getWords, wordJoiner } from '../lib/text.js';
import { partialShuffle } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';

/** Scramble the words of all sources, then re-break them into lines of 4–9 words. Every word is kept once. */
export function wordShuffle(sources, { randomness = 0.6 } = {}, rng = defaultRng) {
    const words = sources.flatMap((s, source) => getWords(s.text).map((text) => ({ text, source })));
    if (words.length === 0) return { text: '', marks: [] };

    const shuffled = partialShuffle(words, randomness, rng);
    const joiner = wordJoiner(sources.map((s) => s.text));
    const b = new ResultBuilder();
    let i = 0;
    while (i < shuffled.length) {
        const lineLen = 4 + randomInt(6, rng);
        if (i > 0) b.add('\n');
        b.addTokens(shuffled.slice(i, i + lineLen), joiner);
        i += lineLen;
    }
    return b.result();
}
