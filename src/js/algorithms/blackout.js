import { defaultRng } from '../lib/random.js';
import { getLines, splitSentences } from '../lib/text.js';
import { ResultBuilder } from '../lib/builder.js';
import { segmentWordCounts, suggestKept } from '../lib/erasure.js';

/**
 * Blackout (erasure poetry): the sources are laid out as a page, and a few
 * words are suggested to keep; everything else is blacked out. You then click
 * words in the result to keep or cover them.
 *
 * Long prose lines are split into sentences so the page has lines to lock.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ keep?: number, randomness?: number }} options
 *   keep       – 0..1; roughly how many of the words to keep
 *   randomness – 0..1; 0 keeps phrases of up to 4 words, 1 keeps single words
 * @returns {{ text, marks, kept }}
 */
export function blackout(sources, { keep = 0.15, randomness = 0.4 } = {}, rng = defaultRng) {
    const b = new ResultBuilder();
    sources.forEach((s, source) => {
        for (const line of getLines(s.text).flatMap((l) => (l.length > 120 ? splitSentences(l) : [l]))) {
            if (b.length > 0) b.add('\n');
            b.add(line, source);
        }
    });
    const { text, marks } = b.result();
    const maxRun = 1 + Math.round((1 - randomness) * 3);
    const kept = suggestKept(segmentWordCounts(text), { keep, maxRun }, rng);
    return { text, marks, kept };
}
