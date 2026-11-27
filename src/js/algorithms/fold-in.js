import { defaultRng } from '../lib/random.js';
import { getLines, getWords, splitSentences, wordJoiner } from '../lib/text.js';
import { ResultBuilder } from '../lib/builder.js';
import { stanzasIfSingle, joinSources } from '../lib/sources.js';

/**
 * Fold-in (Burroughs): fold one page down the middle, lay it over another, and
 * read straight across. Each output line is the left part of a line from one
 * source joined to the right part of the matching line from the next.
 *
 * - Two sources: every line starts in the first and finishes in the second.
 * - More: line i starts in source i and finishes in source i + 1 (cycling).
 * - One source: its stanzas are used as sources; with no stanzas, its first
 *   half is folded over its second half.
 * Long prose lines are split into sentences first, so prose folds as well as verse.
 *
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ fold?: number, randomness?: number }} options
 *   fold       – 0..1; where the fold falls along each line (0.5 = the middle)
 *   randomness – 0..1; how much the fold wanders from line to line
 */
export function foldIn(sources, { fold = 0.5, randomness = 0.3 } = {}, rng = defaultRng) {
    const units = (text) => getLines(text).flatMap((l) => (l.length > 120 ? splitSentences(l) : [l]));
    let pages = stanzasIfSingle(sources).map((s, source) => ({ lines: units(s.text), source }));
    pages = pages.filter((p) => p.lines.length > 0);
    if (pages.length === 0) return { text: '', marks: [] };

    if (pages.length === 1) {
        const { lines, source } = pages[0];
        if (lines.length < 2) return { text: joinSources(sources), marks: [] };
        const half = Math.ceil(lines.length / 2);
        pages = [
            { lines: lines.slice(0, half), source },
            { lines: lines.slice(half), source },
        ];
    }

    const count = Math.max(...pages.map((p) => p.lines.length));
    const joiner = wordJoiner(sources.map((s) => s.text));
    const b = new ResultBuilder();
    for (let i = 0; i < count; i++) {
        const a = pages.length === 2 ? pages[0] : pages[i % pages.length];
        const c = pages.length === 2 ? pages[1] : pages[(i + 1) % pages.length];
        const left = getWords(a.lines[i % a.lines.length]);
        const right = getWords(c.lines[i % c.lines.length]);
        // Fold point for this line: `fold`, nudged by up to ±25% when randomness is 1.
        const f = Math.min(0.95, Math.max(0.05, fold + (rng() - 0.5) * 0.5 * randomness));
        const cutLeft = Math.max(1, Math.round(left.length * f));
        const cutRight = Math.max(0, Math.min(right.length - 1, Math.round(right.length * f)));
        if (i > 0) b.add('\n');
        b.addTokens(
            [...left.slice(0, cutLeft).map((text) => ({ text, source: a.source })), ...right.slice(cutRight).map((text) => ({ text, source: c.source }))],
            joiner,
        );
    }
    return b.result();
}
