import { getAlgorithm } from '../algorithms/index.js';
import { splitSegments } from './segments.js';
import { keptText, keptStats } from './erasure.js';

/** "Memory 2 words · Length 60 words · Coherence ↔ Chaos 60" */
export function describeSettings(entry) {
    const algorithm = getAlgorithm(entry.mode);
    if (!algorithm) return '';
    return Object.entries(algorithm.params)
        .map(([key, spec]) => `${spec.label} ${spec.format(entry.values?.[key] ?? spec.default)}`)
        .join(' · ');
}

/** File name stem, e.g. "text-mixer-words-48213". */
export function fileStem(entry) {
    const label = (getAlgorithm(entry.mode)?.label ?? 'result').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return `text-mixer-${label}-${entry.seed}`;
}

/** Plain-text export: the result as shown (for a blackout, the kept words), nothing else. */
export function toPlainText(entry) {
    const text = keptText(entry);
    return text.endsWith('\n') ? text : `${text}\n`;
}

/**
 * Markdown export: a heading, the result (line breaks kept), then the recipe.
 * `date` is passed in so the output is testable.
 */
export function toMarkdown(entry, date = new Date()) {
    const algorithm = getAlgorithm(entry.mode);
    const text = keptText(entry);
    const { lines, joiner } = splitSegments(text);
    // Hard line breaks for verse; prose stays a paragraph.
    const body = joiner === '\n' ? lines.map((l) => l.replace(/([\\*_`#])/g, '\\$1')).join('  \n') : text;
    const blackout = entry.kept ? (({ kept, total }) => ` · Blackout: ${kept} of ${total} words kept`)(keptStats(entry)) : '';
    const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return [
        `# Text Mixer — ${algorithm?.label ?? entry.mode}`,
        '',
        body,
        '',
        '---',
        '',
        `*${algorithm?.name ?? entry.mode} · ${describeSettings(entry)}${entry.avoid ? ` · Without “${entry.avoid}”` : ''} · Seed ${entry.seed}${blackout}${entry.edited ? ' · Edited by hand' : ''}*  `,
        `*Made with Text Mixer, ${day}*`,
        '',
    ].join('\n');
}
