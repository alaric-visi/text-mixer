/**
 * Tokenisers and counters shared by the algorithms and the UI.
 *
 * Most writing separates words with spaces. Chinese, Japanese, Thai, Lao,
 * Khmer and Burmese don't, so for text mostly in those scripts words are found
 * with Intl.Segmenter (built into modern browsers and Node) and joined back
 * together without spaces.
 */

const SEPARATOR = /^-{3,}$/;
const SPACELESS_CHAR = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/gu;

const segmenter = (granularity) => (typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity }) : null);
const WORDS = segmenter('word');
const GRAPHEMES = segmenter('grapheme');

/** Is this text mostly in a script written without spaces between words? */
export function isSpaceless(text) {
    const letters = (text.match(/\p{L}/gu) ?? []).length;
    if (!letters) return false;
    return (text.match(SPACELESS_CHAR) ?? []).length / letters > 0.3;
}

/** How to join words back together: '' if every text is spaceless, otherwise ' '. */
export function wordJoiner(texts) {
    const list = Array.isArray(texts) ? texts : [texts];
    return list.length && list.every((t) => isSpaceless(t)) ? '' : ' ';
}

/**
 * Words as { text, start, end }. Punctuation stays attached to the word before
 * it (or after it, at the start of a run).
 */
export function wordSpansOf(text) {
    if (!WORDS || !isSpaceless(text)) {
        return [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
    }
    const spans = [];
    let pending = null; // leading punctuation waiting for a word
    for (const seg of WORDS.segment(text)) {
        if (!seg.segment.trim()) {
            pending = null;
            continue;
        }
        const end = seg.index + seg.segment.length;
        const last = spans[spans.length - 1];
        if (seg.isWordLike) {
            const start = pending ? pending.start : seg.index;
            spans.push({ text: text.slice(start, end), start, end });
            pending = null;
        } else if (last && last.end === seg.index) {
            last.end = end; // trailing punctuation joins the word before it
            last.text = text.slice(last.start, end);
        } else {
            pending = pending ?? { start: seg.index };
        }
    }
    return spans;
}

/** Words of a text; `---` source separators are skipped. */
export function getWords(text) {
    return wordSpansOf(text)
        .map((w) => w.text)
        .filter((w) => !SEPARATOR.test(w));
}

/** User-perceived characters: an emoji, or a letter with its accents, counts as one. */
export function graphemes(text) {
    return GRAPHEMES ? Array.from(GRAPHEMES.segment(text), (s) => s.segment) : Array.from(text);
}

/** Non-empty, trimmed lines. Blank lines (stanza breaks) and `---` separators are dropped. */
export function getLines(text) {
    return text
        .split(/\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !SEPARATOR.test(s));
}

/**
 * Split text into separate sources.
 * A line containing only `---` separates sources. If there is none,
 * blank lines (stanza or paragraph breaks) separate them instead.
 * Each source is returned as an array of its non-empty lines.
 */
export function getSources(text) {
    let blocks = text.split(/\n[ \t]*-{3,}[ \t]*(?:\n|$)/);
    if (blocks.length < 2) blocks = text.split(/\n[ \t]*\n/);
    return blocks.map(getLines).filter((lines) => lines.length > 0);
}

/**
 * The gap between two sentences: whitespace after . ! ? or … (plus any closing
 * quote or bracket), but not after common abbreviations such as "Mr." or "e.g.";
 * or, in Chinese and Japanese, straight after 。！？ (plus any closing bracket).
 */
export const SENTENCE_GAP =
    /(?<!\b(?:Mr|Mrs|Ms|Dr|St|Mt|Jr|Sr|Prof|Rev|Capt|Col|Gen|Lt|Sgt|vs|etc|e\.g|i\.e|cf|No)\.)(?<=[.!?…]["”’')\]]?)\s+(?=\S)|(?<=[。！？][」』）]?)\s*(?=[^\s」』）])/g;

/**
 * Split prose into sentences, keeping each sentence's closing punctuation and
 * any closing quote or bracket. Text without sentence breaks comes back whole.
 */
export function splitSentences(text) {
    return text
        .split(SENTENCE_GAP)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
}

/** Line, word and character counts, as shown under the source and result. */
export function countText(text) {
    return {
        lines: getLines(text).length,
        words: getWords(text).length,
        chars: graphemes(text).length,
    };
}
