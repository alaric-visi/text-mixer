import { state, HISTORY_LIMIT, newSource } from './state.js';
import { getAlgorithm } from './algorithms/index.js';
import { DEFAULT_WEIGHT, MAX_SOURCES } from './lib/sources.js';
import { normalizeLetters } from './lib/constraints.js';
import { cleanPreset } from './lib/presets.js';

/**
 * Saves sources, settings and history to localStorage so a reload keeps your work.
 * Everything stays in this browser. Storage can be unavailable (private mode,
 * blocked cookies, quota), so every access is wrapped and failure is silent.
 */
const KEY = 'text-mixer:v1';

const isInt = Number.isInteger;

function cleanKept(kept) {
    if (!Array.isArray(kept)) return null;
    return kept.map((ws) => (Array.isArray(ws) ? ws.filter(isInt) : []));
}

function cleanMarks(marks) {
    if (!Array.isArray(marks)) return [];
    return marks.filter((m) => m && isInt(m.start) && isInt(m.end) && isInt(m.source));
}

export function loadState() {
    try {
        const raw = window.localStorage.getItem(KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);

        if (Array.isArray(saved.sources) && saved.sources.length) {
            state.sources = saved.sources
                .filter((s) => s && typeof s.text === 'string')
                .slice(0, MAX_SOURCES)
                .map((s, i) => ({
                    id: typeof s.id === 'string' ? s.id : newSource().id,
                    name: typeof s.name === 'string' && s.name.trim() ? s.name : `Source ${i + 1}`,
                    text: s.text,
                    weight: isInt(s.weight) ? Math.min(100, Math.max(0, s.weight)) : DEFAULT_WEIGHT,
                }));
            if (!state.sources.length) state.sources = [newSource()];
        } else if (typeof saved.input === 'string') {
            // Saved by version 0.2–0.3, which had a single text field.
            state.sources = [newSource([], saved.input)];
        }

        if (getAlgorithm(saved.mode)) state.mode = saved.mode;
        if (saved.values && typeof saved.values === 'object') state.values = saved.values;
        if (isInt(saved.seed)) state.seed = saved.seed;
        state.seedLocked = saved.seedLocked === true;
        state.showSources = saved.showSources === true;
        state.avoid = normalizeLetters(saved.avoid ?? '');
        if (Array.isArray(saved.steps)) state.steps = saved.steps.filter((id) => getAlgorithm(id)).slice(0, 3);
        else if (getAlgorithm(saved.then)) state.steps = [saved.then]; // version 0.6 had one step
        if (Array.isArray(saved.presets)) state.presets = saved.presets.map(cleanPreset).filter(Boolean).slice(0, 30);
        if (Array.isArray(saved.history)) {
            state.history = saved.history
                .filter((h) => h && typeof h.text === 'string' && getAlgorithm(h.mode))
                .map((h) => ({
                    ...h,
                    locked: Array.isArray(h.locked) ? h.locked.filter(isInt) : [],
                    marks: cleanMarks(h.marks),
                    sourceNames: Array.isArray(h.sourceNames) ? h.sourceNames.map(String) : [],
                    kept: cleanKept(h.kept),
                    avoid: normalizeLetters(h.avoid ?? ''),
                    edited: h.edited === true,
                    steps: Array.isArray(h.steps)
                        ? h.steps.filter((st) => st && getAlgorithm(st.mode)).slice(0, 3)
                        : getAlgorithm(h.then)
                          ? [{ mode: h.then, values: h.thenValues ?? {} }]
                          : [],
                }))
                .slice(0, HISTORY_LIMIT);
        }
    } catch {
        // Corrupt or unavailable storage: start fresh.
    }
}

let timer = null;

/** Save soon (debounced), so typing doesn't write on every keystroke. */
export function saveState() {
    clearTimeout(timer);
    timer = setTimeout(saveNow, 300);
}

/**
 * Save now. Browsers allow about 5 MB per site, which very long texts can
 * exceed; if so, older and larger history items are dropped until it fits,
 * so your sources and settings are always kept.
 */
export function saveNow() {
    clearTimeout(timer);
    const snapshot = (history) =>
        JSON.stringify({
            sources: state.sources,
            mode: state.mode,
            values: state.values,
            seed: state.seed,
            seedLocked: state.seedLocked,
            showSources: state.showSources,
            avoid: state.avoid,
            steps: state.steps,
            presets: state.presets,
            history,
        });
    const attempts = [
        state.history,
        state.history.filter((h) => h.text.length < 100_000).slice(0, 6),
        state.history.slice(0, 1).filter((h) => h.text.length < 500_000),
        [],
    ];
    for (const history of attempts) {
        try {
            window.localStorage.setItem(KEY, snapshot(history));
            return true;
        } catch {
            // Quota exceeded (or storage blocked): try a smaller history.
        }
    }
    return false;
}
