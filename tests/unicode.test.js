import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/nouns.js';

import { ALGORITHMS, mix, defaultValues } from '../src/js/algorithms/index.js';
import { charNgram } from '../src/js/algorithms/char-ngram.js';
import { markovChain } from '../src/js/algorithms/markov.js';
import { wordShuffle } from '../src/js/algorithms/word-shuffle.js';
import { mulberry32 } from '../src/js/lib/random.js';
import { asSources } from '../src/js/lib/sources.js';
import { getWords, graphemes, isSpaceless, splitSentences, wordJoiner, countText } from '../src/js/lib/text.js';
import { lipogram } from '../src/js/lib/constraints.js';
import { keptText } from '../src/js/lib/erasure.js';

const JA = '吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。';
const EMOJI = 'I 💛 cats 🐈‍⬛ and café crème 👩🏽‍🚀 — naïve résumé 🇬🇧!';
const FR = 'Où sont les neiges d’antan ? Déjà l’été s’en va, et l’âme reste.';

test('graphemes keeps emoji and accented letters whole', () => {
    assert.deepEqual(graphemes('🐈‍⬛é👩🏽‍🚀'), ['🐈‍⬛', 'é', '👩🏽‍🚀']);
    assert.equal(countText('🐈‍⬛ é').chars, 3);
});

test('Letters never splits an emoji or accented letter', () => {
    const whole = new Set(graphemes(EMOJI));
    for (const seed of [1, 2, 3, 4, 5]) {
        const out = charNgram(asSources(EMOJI), { n: 2, length: 120, randomness: 0.9 }, mulberry32(seed)).text;
        assert.equal(graphemes(out).length, 120);
        for (const g of graphemes(out)) assert.ok(whole.has(g), `broken character ${JSON.stringify(g)}`);
    }
});

test('Japanese is split into words and sentences, and joined without spaces', () => {
    assert.ok(isSpaceless(JA));
    assert.ok(!isSpaceless(FR));
    const words = getWords(JA);
    assert.ok(words.length > 15, words.join('|'));
    assert.equal(words.join(''), JA, 'words cover the whole text');
    assert.equal(splitSentences(JA).length, 4);
    assert.equal(wordJoiner([JA]), '');
    assert.equal(wordJoiner([JA, FR]), ' ');
});

test('word methods keep Japanese text unspaced', () => {
    const out = wordShuffle(asSources(JA), { randomness: 1 }, mulberry32(1)).text;
    assert.ok(!/ /.test(out));
    assert.deepEqual(getWords(out.replace(/\n/g, '')).length > 0, true);
    const m = markovChain(asSources(JA), { n: 1, length: 30, randomness: 1 }, mulberry32(2)).text;
    assert.ok(!/ /.test(m));
});

test('every method copes with Japanese, French and emoji', () => {
    for (const text of [JA, FR, EMOJI]) {
        for (const { id } of ALGORITHMS) {
            const r = mix(id, asSources(text), defaultValues(id), mulberry32(3));
            assert.equal(typeof r.text, 'string', `${id}: ${text.slice(0, 10)}`);
        }
    }
});

test('lipogram works with accents and other scripts', () => {
    assert.equal(lipogram('Déjà vu et café', 'e'), 'vu', 'é and è count as e');
    assert.equal(lipogram(JA, 'e'), JA);
});

test('blackout kept text has no spaces in Japanese', () => {
    const entry = { text: '吾輩は猫である。名前はまだ無い。', kept: [[0, 1], [0]] };
    assert.ok(!keptText(entry).includes(' '));
});
