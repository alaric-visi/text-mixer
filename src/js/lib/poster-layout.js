/**
 * Poster layout maths, kept separate from drawing so it can be tested.
 * `measure(text, size)` returns the width of `text` at font size `size`.
 */

export const POSTER_FORMATS = {
    square: { label: 'Square', note: '1080 × 1080 px · social posts', width: 1080, height: 1080, zone: 0.36 },
    portrait: { label: 'Portrait', note: '1080 × 1350 px · social posts', width: 1080, height: 1350, zone: 0.33 },
    a4: { label: 'A4', note: '2480 × 3508 px · print at 300 dpi', width: 2480, height: 3508, zone: 0.3 },
};

/**
 * Word-wrap one line to `width`. Continuation rows are indented by `indent`
 * (a hanging indent), so each original line stays distinct. Words wider than
 * a row are broken.
 */
export function wrapLine(text, width, indent, measure, size) {
    const rows = [];
    let row = '';
    let words = []; // index of the line's word that each space-separated piece of the row belongs to
    let first = true;
    const limit = () => (first ? width : width - indent);
    const push = () => {
        rows.push({ text: row, indent: !first, words });
        row = '';
        words = [];
        first = false;
    };
    text.split(/\s+/)
        .filter(Boolean)
        .forEach((word, wi) => {
            const candidate = row ? `${row} ${word}` : word;
            if (measure(candidate, size) <= limit()) {
                row = candidate;
                words.push(wi);
                return;
            }
            if (row) push();
            // Break a word that is wider than a whole row.
            let rest = word;
            while (measure(rest, size) > limit()) {
                let cut = rest.length - 1;
                while (cut > 1 && measure(rest.slice(0, cut), size) > limit()) cut--;
                row = rest.slice(0, cut);
                words = [wi];
                push();
                rest = rest.slice(cut);
            }
            row = rest;
            words = [wi];
        });
    if (row || rows.length === 0) push();
    return rows;
}

/**
 * Find the largest font size (whole pixels, between minSize and maxSize) at
 * which all lines fit the box. If even minSize is too big, the text is cut
 * and the last row ends with "…".
 *
 * @returns {{ size: number, rows: { text: string, indent: boolean }[], truncated: boolean }}
 */
export function fitText(lines, { width, height, measure, minSize, maxSize, lineHeight = 1.5, indent = 1 }) {
    // Each row also records which line it came from (`line`), for blackout drawing.
    const layout = (size) => lines.flatMap((l, li) => wrapLine(l, width, indent * size, measure, size).map((r) => ({ ...r, line: li })));
    const fits = (size) => layout(size).length * size * lineHeight <= height;

    if (!fits(minSize)) {
        const rows = layout(minSize);
        const max = Math.max(1, Math.floor(height / (minSize * lineHeight)));
        const kept = rows.slice(0, max);
        const last = kept[kept.length - 1];
        kept[kept.length - 1] = { ...last, text: `${last.text.replace(/\s*\S{0,3}$/, '')}…` };
        return { size: minSize, rows: kept, truncated: true };
    }

    let lo = minSize;
    let hi = maxSize;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (fits(mid)) lo = mid;
        else hi = mid - 1;
    }
    return { size: lo, rows: layout(lo), truncated: false };
}

/**
 * Largest title size so the title, rotated by `angle` degrees, fits a
 * `boxWidth` × `boxHeight` area. `ratio` is the title's width ÷ font size.
 */
export function fitRotatedTitle(ratio, boxWidth, boxHeight, angle, maxSize) {
    const a = (angle * Math.PI) / 180;
    const sin = Math.abs(Math.sin(a));
    const cos = Math.abs(Math.cos(a));
    const byWidth = boxWidth / (ratio * cos + sin);
    const byHeight = boxHeight / (ratio * sin + cos);
    return Math.max(1, Math.floor(Math.min(maxSize, byWidth, byHeight)));
}
