import { defaultRng, pickWeighted } from '../lib/random.js';
import { getLines } from '../lib/text.js';
import { partialShuffle } from '../lib/shuffle.js';
import { ResultBuilder } from '../lib/builder.js';
import { stanzasIfSingle } from '../lib/sources.js';

/**
 * Cento — a poem stitched together from lines of other poems.
 *
 * Every line of every source is used once. The next line is drawn from a
 * source other than the last one used (while another still has lines left),
 * chosen in proportion to the sources' weights, so heavier sources tend to
 * come first and more often early on. With a single source, its stanzas
 * (blank-line separated) are used as sources.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ randomness?: number }} options
 *   randomness – 0..1; how freely lines are picked from within each source
 *                (0 = in their original order, 1 = any order)
 */
export function cento(sources, { randomness = 0.6 } = {}, rng = defaultRng) {
    const pools = stanzasIfSingle(sources).map((s, source) => ({
        lines: partialShuffle(getLines(s.text), randomness, rng),
        weight: s.weight,
        source,
    }));

    const b = new ResultBuilder();
    let last = null;
    while (pools.some((p) => p.lines.length > 0)) {
        let options = pools.filter((p) => p.lines.length > 0 && p !== last);
        if (options.length === 0) options = [last]; // only the last-used source has lines left
        const p = pickWeighted(options, (o) => o.weight, rng);
        if (b.length > 0) b.add('\n');
        b.add(p.lines.shift(), p.source);
        last = p;
    }
    return b.result();
}
