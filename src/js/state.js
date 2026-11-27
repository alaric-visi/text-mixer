import { DEFAULT_ALGORITHM, defaultValues, getAlgorithm } from './algorithms/index.js';
import { DEFAULT_WEIGHT } from './lib/sources.js';

export const HISTORY_LIMIT = 12;

export function randomSeed() {
    return Math.floor(Math.random() * 100000);
}

let idCounter = 0;
export function newSourceId() {
    idCounter += 1;
    return `s${Date.now().toString(36)}${idCounter}`;
}

/** A new empty source card, named "Source n" with the lowest free n. */
export function newSource(existing = [], text = '') {
    const used = new Set(existing.map((s) => s.name));
    let n = 1;
    while (used.has(`Source ${n}`)) n++;
    return { id: newSourceId(), name: `Source ${n}`, text, weight: DEFAULT_WEIGHT };
}

/**
 * App state. Saved to localStorage by storage.js, so a reload keeps your work.
 * History entries: { text, marks, kept, sourceNames, mode, seed, values, steps, locked, avoid, edited }.
 */
export const state = {
    /** Source cards: [{ id, name, text, weight }] */
    sources: [newSource()],
    mode: DEFAULT_ALGORITHM,
    /** Slider values per mode, e.g. { markov: { n: 2, length: 60, randomness: 60 } } */
    values: {},
    seed: randomSeed(),
    seedLocked: false,
    showSources: false,
    /** Lipogram: letters to leave out of the sources, e.g. "e" */
    avoid: '',
    /** Further methods run on the result, in order (method ids; each uses valuesFor(id)). */
    steps: [],
    /** The person's own saved presets (see lib/presets.js) */
    presets: [],
    history: [],
};

/** Slider values for a mode: saved values over the algorithm's defaults. */
export function valuesFor(mode) {
    return { ...defaultValues(mode), ...(state.values[mode] || {}) };
}

export function setValue(mode, key, value) {
    state.values[mode] = { ...(state.values[mode] || {}), [key]: value };
}

/** One-line description of how a result was made, e.g. "Words · memory 2 words · seed 48213". */
export function describeEntry(entry) {
    const algorithm = getAlgorithm(entry.mode);
    if (!algorithm) return `seed ${entry.seed}`;
    const memory = algorithm.params.n ? ` · memory ${algorithm.params.n.format(entry.values.n)}` : '';
    const avoid = entry.avoid ? ` · without ${[...entry.avoid].map((l) => `“${l}”`).join(' ')}` : '';
    const edited = entry.edited ? ' · edited' : '';
    const then = stepsOf(entry)
        .map((s) => ` → ${getAlgorithm(s.mode)?.label ?? s.mode}`)
        .join('');
    return `${algorithm.label}${memory}${then}${avoid} · seed ${entry.seed}${edited}`;
}

/** Indices of the sources that actually appear in a result. */
export function usedSources(entry) {
    return [...new Set((entry.marks ?? []).map((m) => m.source))].sort((a, b) => a - b);
}

/** An entry's further steps ([{ mode, values }]), including the older single `then` form. */
export function stepsOf(entry) {
    if (Array.isArray(entry.steps)) return entry.steps;
    return entry.then ? [{ mode: entry.then, values: entry.thenValues ?? {} }] : [];
}
