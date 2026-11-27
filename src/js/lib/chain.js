import { mix } from '../algorithms/index.js';
import { ResultBuilder } from './builder.js';
import { wordSpans, keptText } from './erasure.js';

export const MAX_STEPS = 3;

/**
 * Credit each word of `after` to the source its word had in `before`.
 *
 * A later step only sees the previous step's text, so its own marks point at
 * that text, not at the original sources. Most methods keep words whole, so we
 * match words back: each word takes the source of the first unused occurrence
 * of the same word in `before`. Words that the step added itself (marked with
 * one of its own extra sources, such as N+7's dictionary) are credited to
 * `extraBase + (that source - 1)`. Words that can't be traced (Letters invents
 * new ones) are left unmarked.
 */
export function reattribute(after, before, extraBase = null) {
    const queues = new Map();
    for (const m of before.marks) {
        for (const w of wordSpans(before.text.slice(m.start, m.end))) {
            if (!queues.has(w.text)) queues.set(w.text, []);
            queues.get(w.text).push(m.source);
        }
    }
    const ownSource = (pos) => after.marks.find((m) => m.start <= pos && pos < m.end)?.source ?? null;
    const lastSource = new Map();
    const b = new ResultBuilder();
    let pos = 0;
    for (const w of wordSpans(after.text)) {
        b.add(after.text.slice(pos, w.start));
        const own = ownSource(w.start);
        let source = null;
        if (extraBase !== null && own !== null && own >= 1) {
            source = extraBase + own - 1; // added by this step itself
        } else {
            const q = queues.get(w.text);
            if (q && q.length) {
                source = q.shift();
                lastSource.set(w.text, source);
            } else if (lastSource.has(w.text)) {
                source = lastSource.get(w.text); // the word is used more often than it appeared
            }
        }
        b.add(w.text, source);
        pos = w.end;
    }
    b.add(after.text.slice(pos));
    return { ...after, text: b.text, marks: b.marks };
}

/**
 * Run a method, then each further step on the previous result.
 * A blacked-out result passes on only its kept words.
 *
 * @param {{ mode, values, steps?: { mode, values }[], avoid?: string }} recipe
 * @returns {{ text, marks, kept, extraSources }} marks index into
 *   [...sources, ...extraSources]
 */
export function runChain({ mode, values, steps = [], avoid = '' }, sources, rng) {
    const context = { avoid };
    let current = mix(mode, sources, values, rng, context);
    let extra = current.extraSources ?? [];
    steps.slice(0, MAX_STEPS).forEach((step, k) => {
        const input = current.kept ? keptOnly(current) : current;
        if (!input.text.trim()) return;
        const next = mix(step.mode, [{ name: 'Previous step', text: input.text, weight: 50 }], step.values, rng, context);
        const traced = reattribute(next, input, sources.length + extra.length);
        current = { ...traced, kept: next.kept ?? null };
        // A repeated name (N+7 twice) gets its step number, so the key can tell them apart.
        const named = (next.extraSources ?? []).map((n) => (extra.includes(n) ? `${n}, step ${k + 2}` : n));
        extra = [...extra, ...named];
    });
    return { ...current, kept: current.kept ?? null, extraSources: extra };
}

/** A blacked-out result as plain text + marks of its kept words only. */
function keptOnly(result) {
    return reattribute({ text: keptText(result), marks: [] }, { text: result.text, marks: result.marks });
}
