/**
 * Lipogram: writing that avoids one or more letters (Georges Perec wrote a
 * whole novel without "e"). Applied to the sources before mixing, so every
 * method's output is guaranteed to avoid the letters too.
 */

/** Lower-case, accents removed: "É" → "e". */
export function fold(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Clean user input into unique letters: "E, é x" → "ex". At most 6. */
export function normalizeLetters(input) {
    const letters = [...new Set(fold(String(input ?? '')).match(/\p{L}/gu) ?? [])];
    return letters.slice(0, 6).join('');
}

/** Does this word contain any of the letters (ignoring case and accents)? */
export function containsAny(word, letters) {
    const w = fold(word);
    for (const l of letters) if (w.includes(l)) return true;
    return false;
}

/**
 * Remove every word containing any of `letters`, keeping line structure:
 * blank lines and `---` separators stay; lines left empty are dropped.
 */
export function lipogram(text, letters) {
    if (!letters) return text;
    return text
        .split('\n')
        .map((line) => {
            if (!line.trim() || /^\s*-{3,}\s*$/.test(line)) return line;
            const kept = line.split(/\s+/).filter((w) => w && !containsAny(w, letters));
            return kept.length ? kept.join(' ') : null;
        })
        .filter((line) => line !== null)
        .join('\n');
}

/** How many words a lipogram would remove: { removed, total }. */
export function lipogramStats(text, letters) {
    const words = text.split(/\s+/).filter((w) => w && !/^-{3,}$/.test(w));
    const removed = letters ? words.filter((w) => containsAny(w, letters)).length : 0;
    return { removed, total: words.length };
}
