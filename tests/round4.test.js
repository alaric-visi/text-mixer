import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ALGORITHMS, defaultValues } from '../src/js/algorithms/index.js';
import { mulberry32 } from '../src/js/lib/random.js';
import { normalizeSources } from '../src/js/lib/sources.js';
import { reattribute, runChain } from '../src/js/lib/chain.js';
import { wordSpans } from '../src/js/lib/erasure.js';
import { getWords } from '../src/js/lib/text.js';
import { BUILTIN_PRESETS, cleanPreset, describePreset } from '../src/js/lib/presets.js';

const two = normalizeSources([
    { name: 'A', text: 'red green blue\nyellow orange purple', weight: 50 },
    { name: 'B', text: 'one two three\nfour five six', weight: 50 },
]);

const sourceOfWord = (r, w) => r.marks.find((m) => m.start <= w.start && w.start < m.end)?.source;

test('reattribute credits words back to their original sources', () => {
    const before = {
        text: 'red one',
        marks: [
            { start: 0, end: 3, source: 0 },
            { start: 4, end: 7, source: 1 },
        ],
    };
    const after = reattribute({ text: 'one\nred', marks: [] }, before);
    assert.deepEqual(after.marks, [
        { start: 0, end: 3, source: 1 },
        { start: 4, end: 7, source: 0 },
    ]);
});

test('a chain runs the second method on the first result and keeps provenance', () => {
    const A = new Set(getWords(two[0].text));
    for (const { id } of ALGORITHMS.filter((a) => a.id !== 'char-ngram' && a.id !== 'n-plus-7')) {
        const r = runChain(
            { mode: 'markov', values: { n: 1, length: 30, randomness: 80 }, steps: [{ mode: id, values: defaultValues(id) }] },
            two,
            mulberry32(4),
        );
        assert.ok(r.text.trim(), id);
        for (const w of wordSpans(r.text)) {
            const s = sourceOfWord(r, w);
            assert.notEqual(s, undefined, `${id}: "${w.text}" unmarked`);
            assert.equal(s === 0, A.has(w.text), `${id}: "${w.text}" credited to ${s}`);
        }
    }
});

test('a chain ending in Blackout keeps its blackout; one starting with it works on the kept words', () => {
    const end = runChain(
        { mode: 'word-shuffle', values: { randomness: 100 }, steps: [{ mode: 'blackout', values: { keep: 30, randomness: 50 } }] },
        two,
        mulberry32(2),
    );
    assert.ok(Array.isArray(end.kept));
    const start = runChain(
        { mode: 'blackout', values: { keep: 50, randomness: 50 }, steps: [{ mode: 'word-shuffle', values: { randomness: 100 } }] },
        two,
        mulberry32(2),
    );
    assert.equal(start.kept, null);
    assert.ok(getWords(start.text).length < 12);
});

test('chains are seed-stable', () => {
    const recipe = { mode: 'markov', values: { n: 1, length: 30, randomness: 80 }, steps: [{ mode: 'cut-up', values: defaultValues('cut-up') }] };
    assert.deepEqual(runChain(recipe, two, mulberry32(9)), runChain(recipe, two, mulberry32(9)));
});

test('built-in presets are valid and describable', () => {
    for (const p of BUILTIN_PRESETS) {
        const clean = cleanPreset(p);
        assert.ok(clean, p.id);
        assert.ok(describePreset(clean).length > 3);
    }
    assert.equal(describePreset(cleanPreset(BUILTIN_PRESETS[0])), 'Words, memory 1 word · without “e”');
    assert.equal(describePreset(cleanPreset(BUILTIN_PRESETS[1])), 'Cut-up → Line shuffle');
});

test('cleanPreset clamps values and rejects bad presets', () => {
    const p = cleanPreset({ name: '  Mine  ', mode: 'markov', values: { n: 99 }, steps: [{ mode: 'nope' }], avoid: 'E1' });
    assert.equal(p.name, 'Mine');
    assert.equal(p.values.n, 4);
    assert.deepEqual(p.steps, []);
    assert.deepEqual(
        cleanPreset({ mode: 'markov', then: 'cut-up', thenValues: { size: 2 } }).steps,
        [{ mode: 'cut-up', values: { size: 2, randomness: 80 } }],
        'older single-step presets convert',
    );
    assert.equal(p.avoid, 'e');
    assert.equal(cleanPreset({ mode: 'nope' }), null);
    assert.equal(cleanPreset(null), null);
});

// ---------- N+7 and multi-step chains ----------

import { readFileSync } from 'node:fs';
import { setNouns, shiftNoun, findNoun, pluralize, nPlusSeven, DICTIONARY_NAME } from '../src/js/algorithms/n-plus-7.js';

setNouns(readFileSync(new URL('../assets/data/nouns.txt', import.meta.url), 'utf8').split('\n'));
const NOUNS = readFileSync(new URL('../assets/data/nouns.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter(Boolean);
const after = (w, k = 7) => NOUNS[(NOUNS.indexOf(w) + k) % NOUNS.length];

test('the noun list is sorted, unique and plain', () => {
    assert.ok(NOUNS.length > 8000);
    assert.deepEqual(NOUNS, [...new Set(NOUNS)].sort());
    for (const w of NOUNS) assert.match(w, /^[a-z]{3,}$/);
    for (const w of ['the', 'may', 'will', 'and', 'run']) assert.ok(!NOUNS.includes(w), w);
});

test('shiftNoun moves N places, keeping case and plurals', () => {
    assert.equal(shiftNoun('cat', 7), after('cat'));
    assert.equal(shiftNoun('Cat', 7), after('cat')[0].toUpperCase() + after('cat').slice(1));
    assert.equal(shiftNoun('CATS', 7), pluralize(after('cat')).toUpperCase());
    assert.equal(shiftNoun('feet', 1), pluralize(after('foot', 1)));
    assert.equal(shiftNoun('the', 7), null);
    assert.deepEqual(findNoun('cities'), { base: 'city', plural: true });
    assert.equal(pluralize('box'), 'boxes');
    assert.equal(pluralize('city'), 'cities');
    assert.equal(pluralize('day'), 'days');
});

test('nPlusSeven replaces nouns only, keeps punctuation and lines, and credits the dictionary', () => {
    const sources = normalizeSources([{ name: 'Fog', text: 'The fog comes\non little cat feet.', weight: 50 }]);
    const r = nPlusSeven(sources, { offset: 7, share: 1 }, mulberry32(1));
    assert.equal(r.text, `The ${after('fog')} comes\non little ${after('cat')} ${pluralize(after('foot'))}.`);
    assert.deepEqual(r.extraSources, [DICTIONARY_NAME]);
    const dict = r.marks.filter((m) => m.source === 1).map((m) => r.text.slice(m.start, m.end));
    assert.deepEqual(dict, [after('fog'), `${after('cat')} ${pluralize(after('foot'))}`]);
});

test('share 0.1 changes only some nouns', () => {
    const text = Array(40).fill('the cat and the dog').join('\n');
    const r = nPlusSeven(normalizeSources([{ name: 'A', text, weight: 50 }]), { offset: 7, share: 0.1 }, mulberry32(3));
    const changed = (r.text.match(new RegExp(`\\b${after('cat')}\\b`, 'g')) ?? []).length;
    assert.ok(changed > 0 && changed < 20, String(changed));
});

test('multi-step chains run in order and keep every extra source', () => {
    const r = runChain(
        {
            mode: 'n-plus-7',
            values: { offset: 7, share: 100 },
            steps: [
                { mode: 'n-plus-7', values: { offset: 7, share: 100 } },
                { mode: 'line-shuffle', values: { randomness: 0 } },
            ],
        },
        normalizeSources([{ name: 'Fog', text: 'The fog comes', weight: 50 }]),
        mulberry32(1),
    );
    assert.equal(r.text, `The ${after('fog', 14)} comes`);
    assert.deepEqual(r.extraSources, [DICTIONARY_NAME, `${DICTIONARY_NAME}, step 2`]);
    const fogMark = r.marks.find((m) => r.text.slice(m.start, m.end) === after('fog', 14));
    assert.equal(fogMark.source, 2, 'credited to the second dictionary step');
});
