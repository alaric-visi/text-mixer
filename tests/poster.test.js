import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrapLine, fitText, fitRotatedTitle, POSTER_FORMATS } from '../src/js/lib/poster-layout.js';

// A monospace stand-in: every character is 0.6 × the font size wide.
const mono = (text, size) => text.length * size * 0.6;

test('wrapLine wraps at word boundaries with a hanging indent', () => {
    const rows = wrapLine('aaaa bbbb cccc dddd', 10 * 6, 12, mono, 10); // 10 chars per row, 8 when indented
    assert.deepEqual(rows, [
        { text: 'aaaa bbbb', indent: false, words: [0, 1] },
        { text: 'cccc', indent: true, words: [2] },
        { text: 'dddd', indent: true, words: [3] },
    ]);
});

test('wrapLine breaks a word wider than a row', () => {
    const rows = wrapLine('abcdefghijkl', 5 * 6, 0, mono, 10);
    assert.deepEqual(
        rows.map((r) => r.text),
        ['abcde', 'fghij', 'kl'],
    );
});

test('fitText picks the largest size that fits', () => {
    const lines = ['one two three', 'four five'];
    const box = { width: 600, height: 300, measure: mono, minSize: 10, maxSize: 200 };
    const { size, rows, truncated } = fitText(lines, box);
    assert.equal(truncated, false);
    assert.ok(rows.length * size * 1.5 <= 300);
    const bigger = fitText(lines, { ...box, minSize: size + 1, maxSize: size + 1 });
    assert.ok(bigger.truncated || bigger.rows.length * (size + 1) * 1.5 > 300);
});

test('fitText cuts text that cannot fit even at the smallest size', () => {
    const lines = Array.from({ length: 100 }, (_, i) => `line number ${i}`);
    const { size, rows, truncated } = fitText(lines, { width: 400, height: 150, measure: mono, minSize: 10, maxSize: 40 });
    assert.equal(size, 10);
    assert.equal(truncated, true);
    assert.equal(rows.length, 10);
    assert.match(rows[9].text, /…$/);
});

test('fitRotatedTitle keeps a rotated title inside its box', () => {
    const ratio = 6; // title six times wider than tall
    const s = fitRotatedTitle(ratio, 700, 400, -38, 500);
    const a = (38 * Math.PI) / 180;
    assert.ok(ratio * s * Math.cos(a) + s * Math.sin(a) <= 700 + 1);
    assert.ok(ratio * s * Math.sin(a) + s * Math.cos(a) <= 400 + 1);
});

test('poster formats have the expected pixel sizes', () => {
    assert.deepEqual([POSTER_FORMATS.square.width, POSTER_FORMATS.square.height], [1080, 1080]);
    assert.deepEqual([POSTER_FORMATS.a4.width, POSTER_FORMATS.a4.height], [2480, 3508]);
});
