import { getSources } from './text.js';

export const DEFAULT_WEIGHT = 50;
export const MAX_SOURCES = 6;

const SEPARATOR_LINE = /\n?^[ \t]*-{3,}[ \t]*$\n?/m;

/**
 * Turn the source cards into the list the algorithms mix.
 * - A card containing `---` lines becomes several sources ("Name (2)" …).
 * - Empty sources and sources with weight 0 are left out.
 * Returns [{ name, text, weight }].
 */
export function normalizeSources(cards) {
    const out = [];
    for (const card of cards) {
        const weight = Number.isFinite(card.weight) ? card.weight : DEFAULT_WEIGHT;
        if (weight <= 0) continue;
        const parts = card.text
            .split(new RegExp(SEPARATOR_LINE.source, 'gm'))
            .map((p) => p.trim())
            .filter((p) => p.length > 0);
        parts.forEach((text, i) => {
            out.push({ name: parts.length > 1 ? `${card.name} (${i + 1})` : card.name, text, weight });
        });
    }
    return out;
}

/** Shorthand for a single source (used by tests and for plain text). */
export function asSources(text, name = 'Source 1') {
    return normalizeSources([{ name, text, weight: DEFAULT_WEIGHT }]);
}

/**
 * For line-based methods (Cento, Fold-in): if there is only one source,
 * split it into stanzas at blank lines so it can be mixed with itself.
 */
export function stanzasIfSingle(sources) {
    if (sources.length !== 1) return sources;
    const stanzas = getSources(sources[0].text);
    if (stanzas.length < 2) return sources;
    return stanzas.map((lines, i) => ({
        name: `${sources[0].name} (stanza ${i + 1})`,
        text: lines.join('\n'),
        weight: sources[0].weight,
    }));
}

/** All sources' text joined, for display when nothing can be mixed. */
export function joinSources(sources) {
    return sources.map((s) => s.text).join('\n\n');
}
