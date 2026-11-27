import { ResultBuilder, sliceMarks } from './builder.js';
import { SENTENCE_GAP, wordSpansOf } from './text.js';

/**
 * Where a result's lockable segments are, as { start, end } ranges.
 * - Text with line breaks → its non-blank lines, rejoined with '\n'.
 * - Prose on one line (Words, Letters) → its sentences, rejoined with ' '.
 */
export function segmentRanges(text) {
    const ranges = [];
    if (text.includes('\n')) {
        for (const m of text.matchAll(/[^\n]+/g)) {
            if (m[0].trim()) ranges.push(trimRange(text, m.index, m.index + m[0].length));
        }
        return { ranges, joiner: '\n' };
    }
    let start = 0;
    for (const m of text.matchAll(SENTENCE_GAP)) {
        if (text.slice(start, m.index).trim()) ranges.push(trimRange(text, start, m.index));
        start = m.index + m[0].length;
    }
    if (text.slice(start).trim()) ranges.push(trimRange(text, start, text.length));
    return { ranges, joiner: ' ' };
}

function trimRange(text, start, end) {
    while (start < end && /\s/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    return { start, end };
}

/** A result's segments as strings, plus the joiner that rebuilds the text. */
export function splitSegments(text) {
    const { ranges, joiner } = segmentRanges(text);
    return { lines: ranges.map((r) => text.slice(r.start, r.end)), joiner };
}

/**
 * A result's segments as { text, marks, kept } (marks relative to each segment;
 * kept = that segment's visible word indices when the result has a blackout).
 */
export function segmentsWithMarks({ text, marks = [], kept = null }) {
    const { ranges, joiner } = segmentRanges(text);
    return {
        segments: ranges.map((r, i) => ({
            text: text.slice(r.start, r.end),
            marks: sliceMarks(marks, r.start, r.end),
            kept: kept ? (kept[i] ?? []) : undefined,
        })),
        joiner,
    };
}

/**
 * Build a result ({ text, marks, kept }) from segments. If any segment has a
 * blackout, segments without one keep all their words.
 */
export function joinSegments(segments, joiner) {
    const b = new ResultBuilder();
    segments.forEach((seg, i) => {
        if (i > 0) b.add(joiner);
        const offset = b.length;
        b.add(seg.text);
        for (const m of seg.marks) b.marks.push({ start: m.start + offset, end: m.end + offset, source: m.source });
    });
    const anyKept = segments.some((s) => s.kept);
    const kept = anyKept ? segments.map((s) => s.kept ?? wordSpansOf(s.text).map((_, w) => w)) : null;
    return { ...b.result(), kept };
}

/**
 * Re-roll keeping locked segments in place.
 *
 * Returns an array the same length as `old`: locked items unchanged, the rest
 * filled in order from `fresh`. A fresh item whose key matches a locked one is
 * skipped once, so shuffles don't repeat a kept line. If fresh items run out,
 * the remaining unlocked items are left as they were.
 */
export function mergeLocked(old, locked, fresh, key = (x) => x) {
    const keep = new Set(locked.filter((i) => i >= 0 && i < old.length));
    const pool = fresh.slice();
    for (const i of keep) {
        const dup = pool.findIndex((f) => key(f) === key(old[i]));
        if (dup !== -1) pool.splice(dup, 1);
    }
    return old.map((item, i) => (keep.has(i) ? item : pool.length ? pool.shift() : item));
}

/**
 * mergeLocked for whole results ({ text, marks, kept }), keeping provenance
 * marks and blackouts with their lines.
 */
export function mergeLockedResult(oldResult, locked, freshResult) {
    const old = segmentsWithMarks(oldResult);
    const fresh = segmentsWithMarks(freshResult);
    const merged = mergeLocked(old.segments, locked, fresh.segments, (s) => s.text);
    return joinSegments(merged, old.joiner);
}
