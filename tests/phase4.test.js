import { test } from 'node:test';
import assert from 'node:assert/strict';

import { cutUp } from '../src/js/algorithms/cut-up.js';
import { foldIn } from '../src/js/algorithms/fold-in.js';
import { mulberry32 } from '../src/js/lib/random.js';
import { getWords, splitSentences } from '../src/js/lib/text.js';
import { asSources } from '../src/js/lib/sources.js';
import { splitSegments, mergeLocked } from '../src/js/lib/segments.js';
import { encodeRecipe, decodeRecipe } from '../src/js/lib/recipe.js';
import { toMarkdown, toPlainText, describeSettings, fileStem } from '../src/js/lib/export.js';

const sorted = (xs) => xs.slice().sort();
const PROSE =
    'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families.';
const TWO = `one two three four
five six seven eight
---
alpha beta gamma delta
epsilon zeta eta theta`;

// ---------- Cut-up ----------

test('cutUp keeps every word exactly once', () => {
    for (const seed of [1, 2, 3]) {
        const out = cutUp(asSources(PROSE), { size: 3, randomness: 1 }, mulberry32(seed)).text;
        assert.deepEqual(sorted(getWords(out)), sorted(getWords(PROSE)));
    }
});

test('cutUp with no scatter keeps the original word order', () => {
    const out = cutUp(asSources(PROSE), { size: 4, randomness: 0 }, mulberry32(1)).text;
    assert.deepEqual(getWords(out), getWords(PROSE));
});

// ---------- Fold-in ----------

test('foldIn starts each line in source A and ends it in source B', () => {
    const lines = foldIn(asSources(TWO), { fold: 0.5, randomness: 0 }, mulberry32(1)).text.split('\n');
    assert.deepEqual(lines, ['one two gamma delta', 'five six eta theta']);
});

test('foldIn folds a single source onto itself', () => {
    const lines = foldIn(asSources('a b c d\ne f g h\ni j k l\nm n o p'), { fold: 0.5, randomness: 0 }).text.split('\n');
    assert.deepEqual(lines, ['a b k l', 'e f o p']);
});

test('foldIn splits long prose into sentences before folding', () => {
    const out = foldIn(asSources(PROSE), { fold: 0.5, randomness: 0.5 }, mulberry32(4)).text;
    assert.equal(out.split('\n').length, 1);
    const vocab = new Set(getWords(PROSE));
    for (const w of getWords(out)) assert.ok(vocab.has(w), w);
});

// ---------- Segments and locking ----------

test('splitSentences keeps punctuation and closing quotes', () => {
    assert.deepEqual(splitSentences('“Hello,” she said. Is it? Yes! Fine'), ['“Hello,” she said.', 'Is it?', 'Yes!', 'Fine']);
});

test('splitSentences does not split after abbreviations', () => {
    assert.deepEqual(splitSentences('“My dear Mr. Bennet,” said she. Dr. Jones came, e.g. on Sundays. Done.'), [
        '“My dear Mr. Bennet,” said she.',
        'Dr. Jones came, e.g. on Sundays.',
        'Done.',
    ]);
});

test('splitSegments uses lines for verse and sentences for prose', () => {
    assert.deepEqual(splitSegments('a\nb\n\nc'), { lines: ['a', 'b', 'c'], joiner: '\n' });
    assert.deepEqual(splitSegments('One. Two.'), { lines: ['One.', 'Two.'], joiner: ' ' });
});

test('mergeLocked keeps locked lines in place and fills the rest in order', () => {
    const merged = mergeLocked(['A', 'B', 'C', 'D'], [1, 3], ['w', 'x', 'y']);
    assert.deepEqual(merged, ['w', 'B', 'x', 'D']);
});

test('mergeLocked skips a fresh line that duplicates a locked one', () => {
    const merged = mergeLocked(['A', 'B', 'C'], [0], ['C', 'A', 'B']);
    assert.deepEqual(merged, ['A', 'C', 'B']);
});

test('mergeLocked leaves lines as they were when fresh lines run out', () => {
    assert.deepEqual(mergeLocked(['A', 'B', 'C'], [0], ['x']), ['A', 'x', 'C']);
});

test('mergeLocked ignores out-of-range lock indices', () => {
    assert.deepEqual(mergeLocked(['A', 'B'], [5, -1], ['x', 'y']), ['x', 'y']);
});

// ---------- Recipes ----------

test('recipes round-trip through the URL hash', () => {
    const recipe = { mode: 'markov', values: { n: 3, length: 80, randomness: 40 }, seed: 48213 };
    const hash = encodeRecipe(recipe);
    assert.match(hash, /^#recipe=markov&/);
    assert.deepEqual(decodeRecipe(hash), { ...recipe, avoid: '', weights: [], steps: [], name: '' });
});

test('decodeRecipe clamps values and rejects bad input', () => {
    assert.deepEqual(decodeRecipe('#recipe=markov&n=99&seed=5').values.n, 4);
    assert.equal(decodeRecipe('#recipe=nope&seed=5'), null);
    assert.equal(decodeRecipe('#recipe=markov&seed=-1'), null);
    assert.equal(decodeRecipe('#recipe=markov'), null);
    assert.equal(decodeRecipe(''), null);
});

// ---------- Export ----------

test('exports include the text and the recipe', () => {
    const entry = { text: 'line *one*\nline two', mode: 'line-shuffle', seed: 7, values: { randomness: 60 } };
    const md = toMarkdown(entry, new Date('2026-11-27T12:00:00Z'));
    assert.match(md, /^# Text Mixer — Line shuffle/);
    assert.match(md, /line \\\*one\\\* {2}\nline two/);
    assert.match(md, /Seed 7/);
    assert.match(md, /27 November 2026/);
    assert.equal(toPlainText(entry), 'line *one*\nline two\n');
    assert.equal(describeSettings(entry), 'Coherence ↔ Chaos 60');
    assert.equal(fileStem(entry), 'text-mixer-line-shuffle-7');
});

test('--- source separators are never treated as text', () => {
    assert.deepEqual(getWords('a b\n---\nc'), ['a', 'b', 'c']);
    const out = cutUp(asSources(TWO), { size: 2, randomness: 1 }, mulberry32(2)).text;
    assert.ok(!out.includes('---'));
});
