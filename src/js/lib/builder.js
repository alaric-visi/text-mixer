/**
 * Builds a result's text while recording where each piece came from.
 *
 * A result is { text, marks }, where marks are non-overlapping
 * { start, end, source } ranges into text, and `source` is an index into the
 * list of sources that were mixed. Separators (spaces, line breaks) are added
 * with no source. Consecutive pieces from the same source, separated only by
 * whitespace, merge into one mark.
 */
export class ResultBuilder {
    constructor() {
        this.parts = [];
        this.marks = [];
        this.length = 0;
        this.cache = '';
        this.cached = 0; // number of parts already joined into `cache`
        this.gapIsSpace = true; // has only whitespace been added since the last mark?
    }

    add(str, source = null) {
        if (!str) return this;
        const start = this.length;
        this.parts.push(str);
        this.length += str.length;
        if (source === null || source === undefined) {
            if (/\S/.test(str)) this.gapIsSpace = false;
            return this;
        }
        const last = this.marks[this.marks.length - 1];
        if (last && last.source === source && this.gapIsSpace) {
            last.end = this.length;
        } else {
            this.marks.push({ start, end: this.length, source });
        }
        this.gapIsSpace = true;
        return this;
    }

    /** Add tokens ({ text, source }) separated by `sep`. */
    addTokens(tokens, sep = ' ') {
        tokens.forEach((t, i) => {
            if (i > 0) this.add(sep);
            this.add(t.text, t.source);
        });
        return this;
    }

    /** The text so far. Pieces are joined only when asked for, so building stays fast. */
    get text() {
        if (this.cached < this.parts.length) {
            this.cache += this.parts.slice(this.cached).join('');
            this.cached = this.parts.length;
        }
        return this.cache;
    }

    result() {
        return { text: this.text, marks: this.marks };
    }
}

/** Cut a result to `length` characters, trimming marks to match. */
export function clipResult({ text, marks }, length) {
    return {
        text: text.slice(0, length),
        marks: marks.filter((m) => m.start < length).map((m) => ({ ...m, end: Math.min(m.end, length) })),
    };
}

/** Marks that overlap [start, end), shifted so `start` becomes 0. */
export function sliceMarks(marks, start, end) {
    return marks
        .filter((m) => m.end > start && m.start < end)
        .map((m) => ({ start: Math.max(m.start, start) - start, end: Math.min(m.end, end) - start, source: m.source }));
}

/** Renumber a result's sources: map[oldIndex] = newIndex. */
export function remapResult({ text, marks }, map) {
    return { text, marks: marks.map((m) => ({ ...m, source: map[m.source] ?? m.source })) };
}
