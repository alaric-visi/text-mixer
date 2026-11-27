import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/nouns.js';

import { ALGORITHMS, mix, defaultValues } from '../src/js/algorithms/index.js';
import { blackout } from '../src/js/algorithms/blackout.js';
import { mulberry32 } from '../src/js/lib/random.js';
import { asSources, normalizeSources } from '../src/js/lib/sources.js';
import { fold, normalizeLetters, containsAny, lipogram, lipogramStats } from '../src/js/lib/constraints.js';
import { wordSpans, segmentWordCounts, suggestKept, toggleKept, keptText, keptStats } from '../src/js/lib/erasure.js';
import { applyEdit, EDITS_NAME } from '../src/js/lib/edit.js';
import { mergeLockedResult, segmentsWithMarks } from '../src/js/lib/segments.js';
import { encodeRecipe, decodeRecipe } from '../src/js/lib/recipe.js';
import { getWords } from '../src/js/lib/text.js';

const POEM = `The fog comes
on little cat feet.

It sits looking
over harbor and city
on silent haunches
and then moves on.`;

// ---------- Lipogram ----------

test('normalizeLetters cleans input to unique lower-case letters', () => {
    assert.equal(normalizeLetters('E, é x 1!'), 'ex');
    assert.equal(normalizeLetters('abcdefgh'), 'abcdef');
    assert.equal(normalizeLetters(''), '');
});

test('containsAny ignores case and accents', () => {
    assert.ok(containsAny('Élan', 'e'));
    assert.ok(!containsAny('city', 'e'));
    assert.equal(fold('Café'), 'cafe');
});

test('lipogram removes words with the letters and keeps line structure', () => {
    assert.equal(lipogram('The fog comes\non little cat\n\n---\nmoves', 'e'), 'fog\non cat\n\n---');
    assert.equal(lipogram(POEM, ''), POEM);
});

test('every method avoids the letters when its sources do', () => {
    const sources = asSources(lipogram(POEM, 'e'));
    for (const { id } of ALGORITHMS) {
        const out = mix(id, sources, defaultValues(id), mulberry32(3), { avoid: 'e' }).text;
        assert.ok(!/e/i.test(out), `${id}: ${out}`);
    }
});

test('lipogramStats counts removed words', () => {
    assert.deepEqual(lipogramStats('the fog comes', 'e'), { removed: 2, total: 3 });
});

// ---------- Blackout ----------

test('wordSpans and segmentWordCounts', () => {
    assert.deepEqual(wordSpans(' ab  c'), [
        { text: 'ab', start: 1, end: 3 },
        { text: 'c', start: 5, end: 6 },
    ]);
    assert.deepEqual(segmentWordCounts('a b\nc'), [2, 1]);
});

test('suggestKept keeps about the requested share, within lines, in order', () => {
    const counts = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10];
    const kept = suggestKept(counts, { keep: 0.2, maxRun: 3 }, mulberry32(4));
    const n = kept.reduce((a, k) => a + k.length, 0);
    assert.equal(n, 20);
    for (const k of kept) {
        assert.deepEqual(
            k,
            [...k].sort((a, b) => a - b),
        );
        for (const w of k) assert.ok(w >= 0 && w < 10);
    }
});

test('maxRun 1 keeps single words, larger keeps phrases', () => {
    const counts = Array(20).fill(12);
    const runs = (kept) => kept.reduce((a, k) => a + k.filter((w, i) => i > 0 && k[i - 1] === w - 1).length, 0);
    const singles = suggestKept(counts, { keep: 0.15, maxRun: 1 }, mulberry32(2));
    const phrases = suggestKept(counts, { keep: 0.15, maxRun: 4 }, mulberry32(2));
    assert.ok(runs(phrases) > runs(singles));
});

test('toggleKept flips one word', () => {
    assert.deepEqual(toggleKept([[0, 2], [1]], 0, 1), [[0, 1, 2], [1]]);
    assert.deepEqual(toggleKept([[0, 2], [1]], 1, 1), [[0, 2], []]);
});

test('keptText and keptStats', () => {
    const entry = { text: 'the fog comes\non little cat feet', kept: [[1], []] };
    assert.equal(keptText(entry), 'fog');
    assert.deepEqual(keptStats(entry), { kept: 1, total: 7 });
    assert.equal(keptText({ text: 'a b', kept: null }), 'a b');
});

test('blackout lays out the page with marks and a suggestion', () => {
    const sources = normalizeSources([
        { name: 'A', text: 'one two three\nfour five six', weight: 50 },
        { name: 'B', text: 'seven eight nine', weight: 50 },
    ]);
    const r = blackout(sources, { keep: 0.3, randomness: 0.5 }, mulberry32(1));
    assert.equal(r.text, 'one two three\nfour five six\nseven eight nine');
    assert.equal(r.kept.length, 3);
    assert.deepEqual(
        r.marks.map((m) => m.source),
        [0, 1],
    );
    assert.ok(r.kept.flat().length >= 2);
});

test('locked lines keep their blackout; new lines from a non-blackout mix are fully visible', () => {
    const old = { text: 'a b c\nd e f', marks: [], kept: [[0], [2]] };
    const fresh = { text: 'x y\nz', marks: [], kept: null };
    const merged = mergeLockedResult(old, [1], fresh);
    assert.equal(merged.text, 'x y\nd e f');
    assert.deepEqual(merged.kept, [[0, 1], [2]]);
    assert.equal(mergeLockedResult({ text: 'a\nb', marks: [] }, [0], { text: 'x\ny', marks: [] }).kept, null);
});

// ---------- Edit in place ----------

const ENTRY = {
    text: 'Line one\nLine two\nLine three',
    marks: [
        { start: 0, end: 8, source: 0 },
        { start: 9, end: 17, source: 1 },
        { start: 18, end: 28, source: 0 },
    ],
    sourceNames: ['A', 'B'],
    locked: [1],
    kept: null,
};

test('applyEdit keeps unchanged lines, their marks and locks, and credits changes to Your edits', () => {
    const e = applyEdit(ENTRY, 'Line one\nA new line\nLine two');
    assert.equal(e.text, 'Line one\nA new line\nLine two');
    assert.ok(e.edited);
    assert.deepEqual(e.sourceNames, ['A', 'B', EDITS_NAME]);
    assert.deepEqual(e.locked, [2]);
    const segs = segmentsWithMarks(e).segments;
    assert.deepEqual(
        segs.map((s) => s.marks.map((m) => m.source)),
        [[0], [2], [1]],
    );
});

test('applyEdit returns the same entry when nothing changed', () => {
    assert.equal(applyEdit(ENTRY, 'Line one\nLine two\nLine three\n'), ENTRY);
});

test('applyEdit keeps the blackout of unchanged lines', () => {
    const e = applyEdit({ ...ENTRY, kept: [[0], [1], []] }, 'Line one\nchanged words here');
    assert.deepEqual(e.kept, [[0], [0, 1, 2]]);
});

test('applyEdit keeps prose as one paragraph', () => {
    const prose = { text: 'One two. Three four.', marks: [{ start: 0, end: 20, source: 0 }], sourceNames: ['A'], locked: [] };
    const e = applyEdit(prose, 'One two. Five six.');
    assert.equal(e.text, 'One two. Five six.');
    assert.deepEqual(
        segmentsWithMarks(e).segments.map((s) => s.marks[0].source),
        [0, 1],
    );
});

// ---------- Recipes ----------

test('recipes carry lipogram letters', () => {
    const r = { mode: 'markov', values: { n: 2, length: 60, randomness: 60 }, seed: 9, avoid: 'e' };
    assert.deepEqual(decodeRecipe(encodeRecipe(r)), { ...r, weights: [], steps: [], name: '' });
    assert.equal(decodeRecipe('#recipe=markov&seed=9&avoid=E!x').avoid, 'ex');
    assert.equal(decodeRecipe('#recipe=markov&seed=9').avoid, '');
});

test('all methods still mark sources and stay seed-stable', () => {
    for (const { id } of ALGORITHMS) {
        const a = mix(id, asSources(POEM), defaultValues(id), mulberry32(8));
        const b = mix(id, asSources(POEM), defaultValues(id), mulberry32(8));
        assert.deepEqual(a, b, id);
        assert.ok(getWords(a.text).length > 0, id);
    }
});

// ---------- Round 4: word-level edits ----------

import { lcsPairs } from '../src/js/lib/edit.js';

test('lcsPairs finds the longest common word sequence', () => {
    assert.deepEqual(lcsPairs(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd']), [
        [0, 0],
        [2, 2],
        [3, 3],
    ]);
    assert.deepEqual(lcsPairs([], ['a']), []);
});

test('changing one word credits only that word to Your edits', () => {
    const entry = {
        text: 'the fog comes\non little cat feet',
        marks: [
            { start: 0, end: 13, source: 0 },
            { start: 14, end: 31, source: 1 },
        ],
        sourceNames: ['Fog', 'Other'],
        locked: [1],
        kept: null,
    };
    const e = applyEdit(entry, 'the fog comes\non little dog feet');
    const seg = segmentsWithMarks(e).segments[1];
    const byWord = wordSpans(seg.text).map((w) => [w.text, seg.marks.find((m) => m.start <= w.start && w.start < m.end)?.source]);
    assert.deepEqual(byWord, [
        ['on', 1],
        ['little', 1],
        ['dog', 2],
        ['feet', 1],
    ]);
    assert.deepEqual(e.locked, [1], 'a small edit keeps the lock');
});

test('word edits keep the blackout state of surviving words; new words are visible', () => {
    const entry = { text: 'a b c d', marks: [{ start: 0, end: 7, source: 0 }], sourceNames: ['A'], locked: [], kept: [[1, 3]] };
    const e = applyEdit({ ...entry, text: 'a b c d\nx' }, 'a B c d\nx');
    assert.deepEqual(e.kept[0], [1, 3]);
});

test('an unrelated new line is credited wholly to Your edits', () => {
    const e = applyEdit(ENTRY, 'Line one\nSomething else entirely\nLine three');
    const segs = segmentsWithMarks(e).segments;
    assert.deepEqual(segs[1].marks, [{ start: 0, end: 23, source: 2 }]);
});

test('recipes carry source weights, further steps and a preset name', () => {
    const r = {
        mode: 'markov',
        values: { n: 1, length: 80, randomness: 60 },
        seed: 5,
        avoid: '',
        weights: [20, 90],
        steps: [
            { mode: 'cut-up', values: { size: 3, randomness: 80 } },
            { mode: 'line-shuffle', values: { randomness: 25 } },
        ],
        name: 'My scissors',
    };
    assert.deepEqual(decodeRecipe(encodeRecipe(r)), r);
    assert.deepEqual(decodeRecipe('#recipe=markov&seed=5&weights=50').weights, [], 'one weight is not worth carrying');
    assert.deepEqual(decodeRecipe('#recipe=markov&seed=5&weights=10.x.300').weights, [10, 100]);
    assert.deepEqual(
        decodeRecipe('#recipe=markov&seed=5&then=nope.cut-up').steps.map((s) => s.mode),
        ['cut-up'],
    );
    assert.equal(decodeRecipe('#recipe=markov&seed=5&then=a.b.c.d.e.f').steps.length, 0);
});

test('older single-step recipe links still work', () => {
    const r = decodeRecipe('#recipe=cut-up&seed=5&then=line-shuffle&t.randomness=25');
    assert.deepEqual(r.steps, [{ mode: 'line-shuffle', values: { randomness: 25 } }]);
});
