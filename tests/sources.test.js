import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/nouns.js';

import { ALGORITHMS, mix, defaultValues } from '../src/js/algorithms/index.js';
import { markovChain } from '../src/js/algorithms/markov.js';
import { foldIn } from '../src/js/algorithms/fold-in.js';
import { mulberry32, pickWeighted } from '../src/js/lib/random.js';
import { getWords } from '../src/js/lib/text.js';
import { normalizeSources, stanzasIfSingle } from '../src/js/lib/sources.js';
import { ResultBuilder, clipResult, remapResult } from '../src/js/lib/builder.js';
import { mergeLockedResult, segmentsWithMarks } from '../src/js/lib/segments.js';

const GENESIS =
    'In the beginning God created the heaven and the earth. And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters. And God said, Let there be light: and there was light.';
const AUSTEN =
    'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families.';

const two = (wa = 50, wb = 50) =>
    normalizeSources([
        { name: 'Genesis', text: GENESIS, weight: wa },
        { name: 'Austen', text: AUSTEN, weight: wb },
    ]);

/** Every mark's text must come from the source it names (characters for Letters, words otherwise). */
function assertMarksTrue(result, sources, byChar = false) {
    for (const m of result.marks) {
        if (m.source >= sources.length) continue; // a source the method added itself (N+7's dictionary)
        const piece = result.text.slice(m.start, m.end);
        if (byChar) {
            for (const ch of piece.trim()) assert.ok(sources[m.source].text.includes(ch), `"${ch}" is not in ${sources[m.source].name}`);
            continue;
        }
        for (const w of getWords(piece)) {
            assert.ok(getWords(sources[m.source].text).includes(w), `"${w}" is not in ${sources[m.source].name}`);
        }
    }
}

test('normalizeSources splits on --- lines, names parts and drops empty or muted sources', () => {
    const out = normalizeSources([
        { name: 'A', text: 'one\n---\ntwo', weight: 50 },
        { name: 'B', text: '   ', weight: 50 },
        { name: 'C', text: 'three', weight: 0 },
        { name: 'D', text: 'four', weight: 20 },
    ]);
    assert.deepEqual(
        out.map((s) => [s.name, s.text, s.weight]),
        [
            ['A (1)', 'one', 50],
            ['A (2)', 'two', 50],
            ['D', 'four', 20],
        ],
    );
});

test('stanzasIfSingle splits a lone source at blank lines', () => {
    const [s] = normalizeSources([{ name: 'Poem', text: 'a\nb\n\nc\nd', weight: 50 }]);
    assert.deepEqual(
        stanzasIfSingle([s]).map((x) => x.name),
        ['Poem (stanza 1)', 'Poem (stanza 2)'],
    );
});

test('pickWeighted follows the weights', () => {
    const rng = mulberry32(3);
    let heavy = 0;
    for (let i = 0; i < 4000; i++) if (pickWeighted(['a', 'b'], (x) => (x === 'a' ? 3 : 1), rng) === 'a') heavy++;
    assert.ok(Math.abs(heavy / 4000 - 0.75) < 0.03, String(heavy));
});

test('every method marks every word with the source it really came from', () => {
    const sources = two();
    for (const { id } of ALGORITHMS) {
        const result = mix(id, sources, defaultValues(id), mulberry32(7));
        assert.ok(result.marks.length > 0, id);
        assertMarksTrue(result, sources, id === 'char-ngram' || id === 'n-plus-7');
        // Marks are in order and don't overlap
        for (let i = 1; i < result.marks.length; i++) assert.ok(result.marks[i].start >= result.marks[i - 1].end, id);
    }
});

test('the heavier source leads a Words mix', () => {
    const share = (wa, wb) => {
        let a = 0;
        let total = 0;
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
            const r = markovChain(two(wa, wb), { n: 1, length: 80, randomness: 1 }, mulberry32(seed));
            for (const m of r.marks) {
                const n = getWords(r.text.slice(m.start, m.end)).length;
                total += n;
                if (m.source === 0) a += n;
            }
        }
        return a / total;
    };
    assert.ok(share(90, 10) > share(50, 50) + 0.15, `${share(90, 10)} vs ${share(50, 50)}`);
    assert.ok(share(10, 90) < share(50, 50) - 0.15);
});

test('foldIn credits the left of each line to source A and the right to source B', () => {
    const sources = normalizeSources([
        { name: 'A', text: 'one two three four', weight: 50 },
        { name: 'B', text: 'alpha beta gamma delta', weight: 50 },
    ]);
    const r = foldIn(sources, { fold: 0.5, randomness: 0 });
    assert.equal(r.text, 'one two gamma delta');
    assert.deepEqual(r.marks, [
        { start: 0, end: 7, source: 0 },
        { start: 8, end: 19, source: 1 },
    ]);
});

test('ResultBuilder merges same-source runs across spaces only', () => {
    const b = new ResultBuilder().add('a', 0).add(' ').add('b', 0).add('\n').add('c', 1);
    assert.deepEqual(b.result().marks, [
        { start: 0, end: 3, source: 0 },
        { start: 4, end: 5, source: 1 },
    ]);
    assert.deepEqual(clipResult(b.result(), 2), { text: 'a ', marks: [{ start: 0, end: 2, source: 0 }] });
});

test('remapResult renumbers sources', () => {
    const r = {
        text: 'ab',
        marks: [
            { start: 0, end: 1, source: 0 },
            { start: 1, end: 2, source: 1 },
        ],
    };
    assert.deepEqual(
        remapResult(r, [2, 0]).marks.map((m) => m.source),
        [2, 0],
    );
});

test('mergeLockedResult keeps locked lines with their marks', () => {
    const old = {
        text: 'A1\nB1\nA2',
        marks: [
            { start: 0, end: 2, source: 0 },
            { start: 3, end: 5, source: 1 },
            { start: 6, end: 8, source: 0 },
        ],
    };
    const fresh = {
        text: 'x\ny\nz',
        marks: [
            { start: 0, end: 1, source: 1 },
            { start: 2, end: 3, source: 1 },
            { start: 4, end: 5, source: 0 },
        ],
    };
    const merged = mergeLockedResult(old, [1], fresh);
    assert.equal(merged.text, 'x\nB1\ny');
    const { segments } = segmentsWithMarks(merged);
    assert.deepEqual(
        segments.map((s) => s.marks.map((m) => m.source)),
        [[1], [1], [1]],
    );
    assert.deepEqual({ text: segments[1].text, marks: segments[1].marks }, { text: 'B1', marks: [{ start: 0, end: 2, source: 1 }] });
});
