import { defaultRng } from '../lib/random.js';
import { ResultBuilder } from '../lib/builder.js';
import { containsAny } from '../lib/constraints.js';

/**
 * N+7 (Jean Lescure, Oulipo, 1961): replace every noun with the noun seven
 * entries later in a dictionary.
 *
 * The dictionary is assets/data/nouns.txt: about 9,000 common English nouns
 * from WordNet 3.0 (see scripts/build-nouns.py). It is loaded only when this
 * method is used; call setNouns() with it before mixing.
 *
 * A word counts as a noun if it, or its singular, is in the list (the list only
 * holds words that are mainly used as nouns). Case, punctuation and simple
 * plurals are kept. Replaced words are credited to an extra source,
 * "Dictionary (N+7)", so Show sources can mark them.
 */

let NOUNS = null;
let INDEX = null;

export const DICTIONARY_NAME = 'Dictionary (N+7)';

export function setNouns(list) {
    NOUNS = list.map((w) => w.trim()).filter(Boolean);
    INDEX = new Map(NOUNS.map((w, i) => [w, i]));
}

export const nounsLoaded = () => NOUNS !== null;

const IRREGULAR = {
    feet: 'foot',
    teeth: 'tooth',
    geese: 'goose',
    mice: 'mouse',
    men: 'man',
    women: 'woman',
    children: 'child',
    oxen: 'ox',
    lives: 'life',
    wives: 'wife',
    knives: 'knife',
    leaves: 'leaf',
    wolves: 'wolf',
    halves: 'half',
    selves: 'self',
    shelves: 'shelf',
    thieves: 'thief',
    loaves: 'loaf',
};
const IRREGULAR_PLURAL = Object.fromEntries(Object.entries(IRREGULAR).map(([p, s]) => [s, p]));

/** The dictionary form of a word, and whether it was plural. Null if not a known noun. */
export function findNoun(lower) {
    if (INDEX.has(lower)) return { base: lower, plural: false };
    if (IRREGULAR[lower] && INDEX.has(IRREGULAR[lower])) return { base: IRREGULAR[lower], plural: true };
    const tries = [];
    if (lower.endsWith('ies')) tries.push(`${lower.slice(0, -3)}y`);
    if (lower.endsWith('es')) tries.push(lower.slice(0, -2));
    if (lower.endsWith('s') && !lower.endsWith('ss')) tries.push(lower.slice(0, -1));
    for (const t of tries) if (t.length >= 3 && INDEX.has(t)) return { base: t, plural: true };
    return null;
}

export function pluralize(word) {
    if (IRREGULAR_PLURAL[word]) return IRREGULAR_PLURAL[word];
    if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
    if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
    return `${word}s`;
}

/** Copy the capitalisation of `model` onto `word`. */
function matchCase(model, word) {
    if (model.length > 1 && model === model.toUpperCase()) return word.toUpperCase();
    if (model[0] === model[0].toUpperCase()) return word[0].toUpperCase() + word.slice(1);
    return word;
}

/**
 * The noun `offset` places after `word` in the dictionary (wrapping round), or
 * null. With `avoid` letters (a lipogram), it moves on to the next noun that
 * has none of them, so N+7 never brings a left-out letter back.
 */
export function shiftNoun(word, offset, avoid = '') {
    const lower = word.toLowerCase();
    const found = findNoun(lower);
    if (!found) return null;
    let i = INDEX.get(found.base) + offset;
    for (let tries = 0; tries < NOUNS.length; tries++, i++) {
        const next = NOUNS[i % NOUNS.length];
        const out = found.plural ? pluralize(next) : next;
        if (!avoid || !containsAny(out, avoid)) return matchCase(word, out);
    }
    return null;
}

/**
 * @param {{ name: string, text: string, weight: number }[]} sources
 * @param {{ offset?: number, share?: number, avoid?: string }} options
 *   offset – how far along the dictionary to move (7 is the classic)
 *   share  – 0..1; how many of the nouns to change
 *   avoid  – lipogram letters the replacements must not contain
 */
export function nPlusSeven(sources, { offset = 7, share = 1, avoid = '' } = {}, rng = defaultRng) {
    if (!NOUNS) throw new Error('The N+7 noun list is not loaded yet.');
    const dictionary = sources.length;
    const b = new ResultBuilder();
    sources.forEach((s, source) => {
        if (b.length > 0) b.add('\n');
        s.text.split('\n').forEach((line, li) => {
            if (li > 0) b.add('\n');
            let pos = 0;
            for (const m of line.matchAll(/\S+/g)) {
                b.add(line.slice(pos, m.index));
                pos = m.index + m[0].length;
                // Split leading/trailing punctuation from the word itself.
                const parts = m[0].match(/^([^\p{L}]*)(\p{L}[\p{L}'’-]*\p{L}|\p{L})([^\p{L}]*)$/u);
                const replacement = parts && parts[2].length >= 3 && rng() < share ? shiftNoun(parts[2], offset, avoid) : null;
                if (!replacement) {
                    b.add(m[0], source);
                    continue;
                }
                b.add(parts[1], source);
                b.add(replacement, dictionary);
                b.add(parts[3], source);
            }
        });
    });
    return { ...b.result(), extraSources: [DICTIONARY_NAME] };
}
