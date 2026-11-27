import { defaultRng } from '../lib/random.js';
import { getLines } from '../lib/text.js';
import { partialShuffle } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';

/** Reorder whole lines, drawn from all sources. */
export function lineShuffle(sources, { randomness = 0.6 } = {}, rng = defaultRng) {
    const lines = sources.flatMap((s, source) => getLines(s.text).map((text) => ({ text, source })));
    if (lines.length === 0) return { text: '', marks: [] };
    return new ResultBuilder().addTokens(partialShuffle(lines, randomness, rng), '\n').result();
}
