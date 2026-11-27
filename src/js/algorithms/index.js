/**
 * Algorithm registry — the single source of truth for which modes exist.
 * The UI builds the method picker, the one-line description and the sliders
 * from this list, so adding an algorithm means adding one file and one entry here.
 *
 * Every `run` has the signature (sources, options, rng?) => { text, marks }:
 *   sources – [{ name, text, weight }] (see lib/sources.js normalizeSources)
 *   marks   – which source each part of the text came from (see lib/builder.js)
 *   kept    – optional blackout: visible word indices per line (see lib/erasure.js)
 *   extraSources – optional names of sources the method adds itself (e.g. N+7's dictionary);
 *                  marks refer to them as sources.length, sources.length + 1, …
 * `needsNouns: true` means the N+7 word list must be loaded first (see ui/nouns.js).
 * `params` describes the sliders the algorithm uses; their keys become option names.
 */
import { charNgram } from './char-ngram.js';
import { markovChain } from './markov.js';
import { cento } from './cento.js';
import { wordShuffle } from './word-shuffle.js';
import { lineShuffle } from './line-shuffle.js';
import { cutUp } from './cut-up.js';
import { foldIn } from './fold-in.js';
import { blackout } from './blackout.js';
import { nPlusSeven } from './n-plus-7.js';
import { joinSources } from '../lib/sources.js';

const chaos = {
    label: 'Coherence ↔ Chaos',
    min: 0,
    max: 100,
    step: 1,
    default: 60,
    // Slider is 0–100; algorithms take 0–1.
    toOption: (v) => v / 100,
    format: (v) => String(v),
};

export const ALGORITHMS = [
    {
        id: 'char-ngram',
        label: 'Letters',
        name: 'Character n‑gram',
        description:
            'Learns which letter tends to follow each run of letters, then spells out new text. Low memory gives invented words; high memory gives near-quotes. With several sources, their weights set how much each one leads.',
        run: charNgram,
        params: {
            n: { label: 'Memory', min: 2, max: 12, step: 1, default: 4, format: (v) => `${v} letters` },
            length: { label: 'Length', min: 50, max: 2000, step: 10, default: 400, format: (v) => `${v} characters` },
            randomness: chaos,
        },
    },
    {
        id: 'markov',
        label: 'Words',
        name: 'Markov chain',
        description:
            'Learns which word tends to follow each run of words, then writes new text from those odds. With several sources, weights set how much each one leads; memory 1 lets the text cross between them most often.',
        run: markovChain,
        params: {
            n: { label: 'Memory', min: 1, max: 4, step: 1, default: 2, format: (v) => `${v} word${v === 1 ? '' : 's'}` },
            length: { label: 'Length', min: 10, max: 400, step: 5, default: 60, format: (v) => `${v} words` },
            randomness: chaos,
        },
    },
    {
        id: 'cut-up',
        label: 'Cut-up',
        name: 'Cut-up',
        description:
            'Cuts the text into scraps of a few words, shuffles them, and sets them two to a line — the scissors method of Brion Gysin and William Burroughs.',
        run: cutUp,
        params: {
            size: { label: 'Scrap size', min: 2, max: 8, step: 1, default: 4, format: (v) => `~${v} words` },
            randomness: { ...chaos, label: 'Scatter', default: 80 },
        },
    },
    {
        id: 'fold-in',
        label: 'Fold-in',
        name: 'Fold-in',
        description:
            'Folds one text over another and reads straight across: each line starts in one source and finishes in the next. With one source, its stanzas (or its two halves) are folded together.',
        run: foldIn,
        params: {
            fold: { label: 'Fold at', min: 20, max: 80, step: 5, default: 50, toOption: (v) => v / 100, format: (v) => `${v}% across` },
            randomness: { ...chaos, label: 'Straight ↔ Ragged', default: 30 },
        },
    },
    {
        id: 'n-plus-7',
        label: 'N+7',
        name: 'N+7',
        description:
            'Replaces every noun with the noun seven entries later in a dictionary of about 9,000 common nouns — the Oulipo’s classic constraint. Change N to move further along.',
        run: nPlusSeven,
        needsNouns: true,
        params: {
            offset: { label: 'N', min: 1, max: 20, step: 1, default: 7, format: (v) => `+${v}` },
            share: { label: 'Nouns changed', min: 10, max: 100, step: 10, default: 100, toOption: (v) => v / 100, format: (v) => `${v}%` },
        },
    },
    {
        id: 'cento',
        label: 'Cento',
        name: 'Cento',
        description:
            'Stitches a new poem from lines of several sources, alternating between them; heavier sources lead. With one source, its stanzas take turns.',
        run: cento,
        params: { randomness: { ...chaos, label: 'Order ↔ Freedom' } },
    },
    {
        id: 'blackout',
        label: 'Blackout',
        name: 'Blackout',
        description: 'Lays your text out as a page, suggests a few words to keep and blacks out the rest. Click words in the result to keep or cover them.',
        run: blackout,
        params: {
            keep: { label: 'Keep', min: 5, max: 50, step: 5, default: 15, toOption: (v) => v / 100, format: (v) => `${v}% of words` },
            randomness: { ...chaos, label: 'Phrases ↔ Single words', default: 40 },
        },
    },
    {
        id: 'word-shuffle',
        label: 'Word shuffle',
        name: 'Word shuffle',
        description: 'Scrambles the words and breaks them into new lines. Every word is kept, just moved.',
        run: wordShuffle,
        params: { randomness: chaos },
    },
    {
        id: 'line-shuffle',
        label: 'Line shuffle',
        name: 'Line shuffle',
        description: 'Keeps each line whole and changes their order.',
        run: lineShuffle,
        params: { randomness: chaos },
    },
];

export const DEFAULT_ALGORITHM = 'markov';

export function getAlgorithm(id) {
    return ALGORITHMS.find((a) => a.id === id);
}

/** Default slider values for an algorithm, e.g. { n: 2, length: 60, randomness: 60 }. */
export function defaultValues(id) {
    const algorithm = getAlgorithm(id);
    if (!algorithm) return {};
    return Object.fromEntries(Object.entries(algorithm.params).map(([k, p]) => [k, p.default]));
}

/** Convert slider values to algorithm options (e.g. randomness 60 → 0.6). */
export function toOptions(id, values) {
    const algorithm = getAlgorithm(id);
    if (!algorithm) return {};
    return Object.fromEntries(
        Object.entries(algorithm.params).map(([k, p]) => {
            const v = values[k] ?? p.default;
            return [k, p.toOption ? p.toOption(v) : v];
        }),
    );
}

/** Does running these methods need the N+7 noun list? */
export function needsNouns(ids) {
    return ids.some((id) => getAlgorithm(id)?.needsNouns);
}

/**
 * Run an algorithm by id on normalised sources with slider values.
 * `context` adds options that aren't sliders, such as `avoid` (lipogram
 * letters, which N+7 must respect when it picks new words).
 * Returns { text, marks }. Unknown ids return the sources' text unchanged.
 */
export function mix(id, sources, values, rng, context = {}) {
    const algorithm = getAlgorithm(id);
    return algorithm ? algorithm.run(sources, { ...context, ...toOptions(id, values) }, rng) : { text: joinSources(sources), marks: [] };
}
