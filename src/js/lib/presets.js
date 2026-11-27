import { getAlgorithm, defaultValues } from '../algorithms/index.js';
import { normalizeLetters } from './constraints.js';

/**
 * Presets: a named method + settings (+ optional second step and lipogram).
 * Built-in presets are starting points named after the writers whose methods
 * they echo; people can save their own.
 */
export const BUILTIN_PRESETS = [
    {
        id: 'builtin-perec',
        name: 'No “e” (after Perec)',
        mode: 'markov',
        values: { n: 1, length: 80, randomness: 60 },
        avoid: 'e',
    },
    {
        id: 'builtin-burroughs',
        name: 'Cut-up, then shuffle the lines',
        mode: 'cut-up',
        values: { size: 3, randomness: 90 },
        steps: [{ mode: 'line-shuffle', values: { randomness: 100 } }],
    },
    {
        id: 'builtin-erasure',
        name: 'Sparse erasure poem',
        mode: 'blackout',
        values: { keep: 10, randomness: 20 },
    },
    {
        id: 'builtin-dream',
        name: 'Dream logic',
        mode: 'char-ngram',
        values: { n: 5, length: 500, randomness: 90 },
    },
    {
        id: 'builtin-oulipo',
        name: 'N+7, then N+7 again',
        mode: 'n-plus-7',
        values: { offset: 7, share: 100 },
        steps: [{ mode: 'n-plus-7', values: { offset: 7, share: 100 } }],
    },
    {
        id: 'builtin-collage',
        name: 'Collage: Words, then blackout',
        mode: 'markov',
        values: { n: 1, length: 120, randomness: 70 },
        steps: [{ mode: 'blackout', values: { keep: 25, randomness: 30 } }],
    },
];

/** Fill in and clamp a preset so it's safe to apply. Returns null if unusable. */
export function cleanPreset(p) {
    if (!p || typeof p !== 'object' || !getAlgorithm(p.mode)) return null;
    const clampValues = (mode, values) => {
        const out = defaultValues(mode);
        for (const [k, spec] of Object.entries(getAlgorithm(mode).params)) {
            const v = Number(values?.[k]);
            if (Number.isFinite(v)) out[k] = Math.min(spec.max, Math.max(spec.min, Math.round(v)));
        }
        return out;
    };
    // Older presets had a single `then` step.
    const rawSteps = Array.isArray(p.steps) ? p.steps : p.then ? [{ mode: p.then, values: p.thenValues }] : [];
    const steps = rawSteps
        .filter((s) => s && getAlgorithm(s.mode))
        .slice(0, 3)
        .map((s) => ({ mode: s.mode, values: clampValues(s.mode, s.values) }));
    return {
        id: typeof p.id === 'string' ? p.id : `p${Date.now().toString(36)}`,
        name:
            String(p.name ?? 'Preset')
                .trim()
                .slice(0, 40) || 'Preset',
        mode: p.mode,
        values: clampValues(p.mode, p.values),
        steps,
        avoid: normalizeLetters(p.avoid ?? ''),
    };
}

/** "Words, memory 1 word → Line shuffle · without “e”" */
export function describePreset(p) {
    const a = getAlgorithm(p.mode);
    const memory = a.params.n ? `, memory ${a.params.n.format(p.values.n)}` : '';
    const then = (p.steps ?? []).map((s) => ` → ${getAlgorithm(s.mode).label}`).join('');
    const avoid = p.avoid ? ` · without ${[...p.avoid].map((l) => `“${l}”`).join(' ')}` : '';
    return `${a.label}${memory}${then}${avoid}`;
}
