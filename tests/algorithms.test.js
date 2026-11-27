// Run with: npm test   (uses Node's built-in test runner, no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/nouns.js';

import { ALGORITHMS, mix, defaultValues, toOptions } from '../src/js/algorithms/index.js';
import { charNgram } from '../src/js/algorithms/char-ngram.js';
import { markovChain } from '../src/js/algorithms/markov.js';
import { cento } from '../src/js/algorithms/cento.js';
import { lineShuffle } from '../src/js/algorithms/line-shuffle.js';
import { wordShuffle } from '../src/js/algorithms/word-shuffle.js';
import { mulberry32 } from '../src/js/lib/random.js';
import { mostCommon, partialShuffle } from '../src/js/lib/shuffle.js';
import { getWords, getLines, getSources, countText } from '../src/js/lib/text.js';
import { asSources } from '../src/js/lib/sources.js';

const SAMPLE = `The fog comes in on little feet.
It sits looking over harbour and city
on silent haunches and then moves on.
The river runs and the river turns.
Lamps come on along the quay.`;

const TWO_SOURCES = `a1
a2
a3
---
b1
b2
b3`;

const sorted = (xs) => xs.slice().sort();

test('every registered algorithm returns a non-empty string with its defaults', () => {
    for (const { id } of ALGORITHMS) {
        const out = mix(id, asSources(SAMPLE), defaultValues(id), mulberry32(1)).text;
        assert.equal(typeof out, 'string', id);
        assert.ok(out.length > 0, id);
    }
});

test('same seed gives same output', () => {
    for (const { id } of ALGORITHMS) {
        const a = mix(id, asSources(SAMPLE), defaultValues(id), mulberry32(42)).text;
        const b = mix(id, asSources(SAMPLE), defaultValues(id), mulberry32(42)).text;
        assert.equal(a, b, id);
    }
});

test('unknown algorithm returns input unchanged', () => {
    assert.equal(mix('nope', asSources(SAMPLE), {}).text, SAMPLE);
});

test('slider values are converted to options', () => {
    assert.deepEqual(toOptions('markov', { n: 3, length: 20, randomness: 25 }), { n: 3, length: 20, randomness: 0.25 });
    assert.deepEqual(toOptions('cento', {}), { randomness: 0.6 });
});

test('charNgram output is exactly the requested length and uses only source characters', () => {
    const alphabet = new Set(SAMPLE);
    for (const seed of [1, 2, 3, 4, 5]) {
        const out = charNgram(asSources(SAMPLE), { n: 4, length: 300, randomness: 0.6 }, mulberry32(seed)).text;
        assert.equal(out.length, 300);
        for (const ch of out) assert.ok(alphabet.has(ch), `unexpected char ${JSON.stringify(ch)}`);
    }
});

test('charNgram returns very short input as-is', () => {
    assert.equal(charNgram(asSources('abc'), { n: 4 }).text, 'abc');
});

test('markovChain gives exactly the requested number of words, all from the source', () => {
    const vocab = new Set(getWords(SAMPLE));
    const out = markovChain(asSources(SAMPLE), { n: 2, length: 50, randomness: 1 }, mulberry32(3)).text;
    const words = getWords(out);
    assert.equal(words.length, 50);
    for (const w of words) assert.ok(vocab.has(w), w);
});

test('markovChain starts on a capitalised word when one exists', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const out = markovChain(asSources(SAMPLE), { n: 1, length: 10, randomness: 1 }, mulberry32(seed)).text;
        assert.match(out, /^[A-Z]/);
    }
});

test('wordShuffle keeps exactly the same words', () => {
    for (const seed of [1, 9, 23, 77]) {
        const out = wordShuffle(asSources(SAMPLE), { randomness: 1 }, mulberry32(seed)).text;
        assert.deepEqual(sorted(getWords(out)), sorted(getWords(SAMPLE)));
    }
});

test('lineShuffle keeps exactly the same lines', () => {
    const out = lineShuffle(asSources(SAMPLE), { randomness: 1 }, mulberry32(9)).text;
    assert.deepEqual(sorted(getLines(out)), sorted(getLines(SAMPLE)));
});

test('randomness 0 leaves line order untouched', () => {
    assert.deepEqual(getLines(lineShuffle(asSources(SAMPLE), { randomness: 0 }).text), getLines(SAMPLE));
});

test('getSources splits on --- first, then on blank lines', () => {
    assert.equal(getSources(TWO_SOURCES).length, 2);
    assert.equal(getSources('a\nb\n\nc\nd').length, 2);
    assert.equal(getSources('a\nb\nc').length, 1);
});

test('cento uses every line once and alternates between sources', () => {
    for (const seed of [1, 2, 3, 4]) {
        const lines = cento(asSources(TWO_SOURCES), { randomness: 1 }, mulberry32(seed)).text.split('\n');
        assert.deepEqual(sorted(lines), ['a1', 'a2', 'a3', 'b1', 'b2', 'b3']);
        for (let i = 1; i < lines.length; i++) assert.notEqual(lines[i][0], lines[i - 1][0], lines.join(' '));
    }
});

test('cento with randomness 0 keeps each source in its original order', () => {
    const lines = cento(asSources(TWO_SOURCES), { randomness: 0 }, mulberry32(5)).text.split('\n');
    assert.deepEqual(
        lines.filter((l) => l[0] === 'a'),
        ['a1', 'a2', 'a3'],
    );
    assert.deepEqual(
        lines.filter((l) => l[0] === 'b'),
        ['b1', 'b2', 'b3'],
    );
});

test('partialShuffle: does not mutate, keeps items, 0 is identity', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = partialShuffle(input, 1, mulberry32(5));
    assert.deepEqual(input, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(sorted(out), input);
    assert.deepEqual(partialShuffle(input, 0, mulberry32(5)), input);
});

test('partialShuffle at randomness 1 is roughly uniform', () => {
    const rng = mulberry32(11);
    const firstCounts = [0, 0, 0, 0];
    const runs = 8000;
    for (let i = 0; i < runs; i++) firstCounts[partialShuffle([0, 1, 2, 3], 1, rng)[0]]++;
    for (const c of firstCounts) assert.ok(Math.abs(c / runs - 0.25) < 0.03, String(firstCounts));
});

test('mostCommon picks the most frequent value', () => {
    assert.equal(mostCommon(['a', 'b', 'b', 'c']), 'b');
    assert.equal(mostCommon(['x']), 'x');
});

test('countText counts lines, words and characters', () => {
    assert.deepEqual(countText('one two\n\nthree'), { lines: 2, words: 3, chars: 14 });
});
