import { getAlgorithm, defaultValues } from '../algorithms/index.js';
import { normalizeLetters } from './constraints.js';

/**
 * A "recipe" is everything needed to repeat a mix except the text: method,
 * slider values, seed, further steps, lipogram letters, source weights and,
 * for a shared preset, its name. Recipes travel in the URL *hash*, which
 * browsers never send to the server, and never include the text itself.
 *
 *   #recipe=markov&n=1&length=80&randomness=60&seed=48213
 *     &then=cut-up.line-shuffle&t1.size=3&t2.randomness=100   (further steps)
 *     &avoid=e&weights=20.90&name=My%20scissors
 *
 * Older links with a single step (`then=x&t.key=v`) still work.
 */

const MAX_STEPS = 3;

function clampValues(mode, read) {
    const values = defaultValues(mode);
    for (const [key, spec] of Object.entries(getAlgorithm(mode).params)) {
        const raw = read(key);
        if (raw !== null && raw !== '' && Number.isFinite(Number(raw))) {
            values[key] = Math.min(spec.max, Math.max(spec.min, Math.round(Number(raw))));
        }
    }
    return values;
}

export function encodeRecipe({ mode, values, seed, avoid = '', weights = [], steps = [], name = '' }) {
    const params = new URLSearchParams({ recipe: mode });
    for (const key of Object.keys(getAlgorithm(mode)?.params ?? {})) {
        if (values[key] !== undefined) params.set(key, String(values[key]));
    }
    params.set('seed', String(seed));
    const valid = steps.filter((s) => getAlgorithm(s.mode)).slice(0, MAX_STEPS);
    if (valid.length) {
        params.set('then', valid.map((s) => s.mode).join('.'));
        valid.forEach((s, i) => {
            for (const key of Object.keys(getAlgorithm(s.mode).params)) {
                if (s.values?.[key] !== undefined) params.set(`t${i + 1}.${key}`, String(s.values[key]));
            }
        });
    }
    if (avoid) params.set('avoid', avoid);
    if (weights.length > 1) params.set('weights', weights.map((w) => Math.round(w)).join('.'));
    if (name.trim()) params.set('name', name.trim().slice(0, 40));
    return `#${params.toString()}`;
}

/**
 * Parse a hash back into { mode, values, seed, avoid, weights, steps, name },
 * or null if it isn't a valid recipe. Values are clamped to each slider's
 * range; unknown keys and methods are ignored.
 */
export function decodeRecipe(hash) {
    const params = new URLSearchParams(String(hash).replace(/^#/, ''));
    const mode = params.get('recipe');
    if (!getAlgorithm(mode)) return null;
    const values = clampValues(mode, (key) => params.get(key));

    if (!params.has('seed')) return null;
    const seed = Number(params.get('seed'));
    if (!Number.isInteger(seed) || seed < 0 || seed > 999999999) return null;

    const weights = (params.get('weights') ?? '')
        .split('.')
        .filter((w) => /^\d{1,3}$/.test(w))
        .map((w) => Math.min(100, Number(w)))
        .slice(0, 6);

    const steps = (params.get('then') ?? '')
        .split('.')
        .slice(0, MAX_STEPS)
        .map((id, i) => {
            if (!getAlgorithm(id)) return null;
            // `t.` is the older single-step prefix.
            const read = (key) => params.get(`t${i + 1}.${key}`) ?? (i === 0 ? params.get(`t.${key}`) : null);
            return { mode: id, values: clampValues(id, read) };
        })
        .filter(Boolean);

    return {
        mode,
        values,
        seed,
        avoid: normalizeLetters(params.get('avoid') ?? ''),
        weights: weights.length > 1 ? weights : [],
        steps,
        name: (params.get('name') ?? '').trim().slice(0, 40),
    };
}
