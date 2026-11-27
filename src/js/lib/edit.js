import { segmentsWithMarks, joinSegments, segmentRanges } from './segments.js';
import { ResultBuilder } from './builder.js';
import { wordSpans } from './erasure.js';
import { wordJoiner } from './text.js';

export const EDITS_NAME = 'Your edits';

/**
 * Longest common subsequence of two word lists.
 * Returns pairs [i, j] meaning a[i] === b[j], in order.
 */
export function lcsPairs(a, b) {
    const n = a.length;
    const m = b.length;
    const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
        }
    }
    const pairs = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        if (a[i] === b[j]) {
            pairs.push([i, j]);
            i++;
            j++;
        } else if (t[i + 1][j] >= t[i][j + 1]) i++;
        else j++;
    }
    return pairs;
}

/** The source of the character at `pos` in a segment, or null. */
function sourceAt(marks, pos) {
    const m = marks.find((mk) => mk.start <= pos && pos < mk.end);
    return m ? m.source : null;
}

/**
 * Rebuild a changed line word by word against the old line it most resembles:
 * words that survive keep their source (and their blackout state); new words
 * are credited to `editsIndex` and are visible.
 */
function diffSegment(oldSeg, text, editsIndex) {
    const oldWords = wordSpans(oldSeg.text);
    const newWords = wordSpans(text);
    const pairs = new Map(
        lcsPairs(
            oldWords.map((w) => w.text),
            newWords.map((w) => w.text),
        ).map(([i, j]) => [j, i]),
    );
    const oldKept = oldSeg.kept ? new Set(oldSeg.kept) : null;

    const b = new ResultBuilder();
    const kept = [];
    const joiner = wordJoiner(text);
    newWords.forEach((w, j) => {
        if (j > 0) b.add(joiner);
        const i = pairs.get(j);
        if (i === undefined) {
            b.add(w.text, editsIndex);
            kept.push(j);
        } else {
            b.add(w.text, sourceAt(oldSeg.marks, oldWords[i].start));
            if (!oldKept || oldKept.has(i)) kept.push(j);
        }
    });
    const { text: rebuilt, marks } = b.result();
    return { text: rebuilt, marks, kept: oldKept ? kept : undefined };
}

/** Share of words two lines have in common (0..1). */
function similarity(a, b) {
    const wa = wordSpans(a).map((w) => w.text);
    const wb = wordSpans(b).map((w) => w.text);
    if (!wa.length || !wb.length) return 0;
    return lcsPairs(wa, wb).length / Math.max(wa.length, wb.length);
}

/**
 * Apply a hand edit to a result entry.
 *
 * - Unchanged lines (or sentences) keep their source marks, blackout and lock.
 * - A changed line is compared word by word with the old line it most
 *   resembles: surviving words keep their source and blackout state, and only
 *   new words are credited to a "Your edits" source. A locked line stays
 *   locked after a small edit.
 * - Wholly new lines are credited to "Your edits".
 * The text is normalised to the result's joiner (prose stays one paragraph;
 * verse keeps its line breaks).
 *
 * @returns a new entry, or the same entry if nothing changed
 */
export function applyEdit(entry, newText) {
    const clean = newText
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .trim();
    if (clean === entry.text) return entry;

    const old = segmentsWithMarks(entry);
    const lockedSet = new Set(entry.locked ?? []);
    const used = new Set();

    // Split the edited text the same way results are split.
    const asLines = clean.includes('\n') || old.joiner === '\n';
    const ranges = asLines
        ? [...clean.matchAll(/[^\n]+/g)].filter((m) => m[0].trim()).map((m) => ({ start: m.index, end: m.index + m[0].length }))
        : segmentRanges(clean).ranges;
    const texts = ranges.map((r) => clean.slice(r.start, r.end).trim());

    const sourceNames = (entry.sourceNames ?? []).slice();
    let editsIndex = sourceNames.indexOf(EDITS_NAME);
    const edits = () => {
        if (editsIndex === -1) {
            sourceNames.push(EDITS_NAME);
            editsIndex = sourceNames.length - 1;
        }
        return editsIndex;
    };

    // Pass 1: exact matches, so unchanged lines are never claimed by edited ones.
    const matchOf = texts.map((text) => {
        const j = old.segments.findIndex((s, k) => !used.has(k) && s.text === text);
        if (j !== -1) used.add(j);
        return j;
    });

    // Pass 2: changed lines, matched to the most similar unused old line.
    const locked = [];
    const segments = texts.map((text, i) => {
        if (matchOf[i] !== -1) {
            if (lockedSet.has(matchOf[i])) locked.push(i);
            return old.segments[matchOf[i]];
        }
        let best = -1;
        let bestScore = 0.34; // at least a third of the words in common
        old.segments.forEach((s, k) => {
            if (used.has(k)) return;
            const score = similarity(s.text, text);
            if (score > bestScore) {
                best = k;
                bestScore = score;
            }
        });
        if (best === -1) return { text, marks: [{ start: 0, end: text.length, source: edits() }], kept: undefined };
        used.add(best);
        if (lockedSet.has(best)) locked.push(i);
        return diffSegment(old.segments[best], text, edits());
    });

    // Drop the "Your edits" name again if, in the end, nothing used it.
    const joiner = asLines ? '\n' : old.joiner;
    const { text, marks, kept } = joinSegments(segments, joiner);
    if (
        editsIndex !== -1 &&
        !marks.some((m) => m.source === editsIndex) &&
        editsIndex === sourceNames.length - 1 &&
        !(entry.sourceNames ?? []).includes(EDITS_NAME)
    ) {
        sourceNames.pop();
    }
    return { ...entry, text, marks, kept: entry.kept ? kept : null, locked, sourceNames, edited: true };
}
