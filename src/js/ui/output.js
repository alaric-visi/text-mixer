import { els, h, prefersReducedMotion } from './dom.js';
import { countText } from '../lib/text.js';
import { segmentsWithMarks } from '../lib/segments.js';
import { wordSpans, keptStats } from '../lib/erasure.js';
import { describeEntry, usedSources } from '../state.js';
import { showStatus } from './status.js';

const FADE_MS = 180;
let fadeTimer = null;

function lockButton(index, locked, text, onToggle) {
    const short = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    const btn = h('button', {
        type: 'button',
        class: 'lock-toggle',
        'aria-pressed': String(locked),
        'aria-label': `${locked ? 'Unlock' : 'Lock'} line ${index + 1}: ${short}`,
        title: locked ? 'Locked: kept when you mix again' : 'Lock this line to keep it when you mix again',
        onClick: () => onToggle(index),
    });
    btn.innerHTML =
        '<svg class="icon icon--unlocked" aria-hidden="true"><use href="#i-unlocked"/></svg>' +
        '<svg class="icon icon--locked" aria-hidden="true"><use href="#i-locked"/></svg>';
    return btn;
}

function renderFootHint(entry, handlers, mode) {
    if (mode === 'erase') {
        const { kept, total } = keptStats(entry);
        const btn = (text, onClick) => h('button', { type: 'button', class: 'text-btn', text, onClick });
        els.lockHint.replaceChildren(
            `Click words to keep or cover them · ${kept} of ${total} kept.`,
            btn('Suggest', handlers.onSuggest),
            btn('Show all', handlers.onShowAll),
            btn('Cover all', handlers.onCoverAll),
        );
        return;
    }
    const onUnlockAll = handlers.onUnlockAll;
    const n = entry.locked?.length ?? 0;
    if (n === 0) {
        els.lockHint.textContent = 'Lock the lines you like — Mix replaces only the rest.';
        return;
    }
    els.lockHint.replaceChildren(
        `${n} locked line${n === 1 ? '' : 's'} will be kept.`,
        h('button', { type: 'button', class: 'text-btn', text: 'Unlock all', onClick: onUnlockAll }),
    );
}

/** Number of distinct source styles; more sources than this reuse them. */
const STYLE_COUNT = 6;

/** A segment's text as plain text, or as spans marked by source. */
function segmentContent(seg, names, marked) {
    if (!marked || seg.marks.length === 0) return [seg.text];
    const out = [];
    let pos = 0;
    for (const m of seg.marks) {
        if (m.start > pos) out.push(seg.text.slice(pos, m.start));
        out.push(
            h('span', {
                class: `src src-${m.source % STYLE_COUNT}`,
                title: names[m.source] ?? '',
                text: seg.text.slice(m.start, m.end),
            }),
        );
        pos = m.end;
    }
    if (pos < seg.text.length) out.push(seg.text.slice(pos));
    return out;
}

/** A blacked-out segment: kept words visible, runs of covered words as one bar. */
function blackoutContent(seg) {
    const keep = new Set(seg.kept);
    const words = wordSpans(seg.text);
    const out = [];
    let pos = 0;
    let i = 0;
    while (i < words.length) {
        if (keep.has(i)) {
            out.push(seg.text.slice(pos, words[i].end));
            pos = words[i].end;
            i++;
            continue;
        }
        let j = i;
        while (j + 1 < words.length && !keep.has(j + 1)) j++;
        out.push(seg.text.slice(pos, words[i].start));
        out.push(h('span', { class: 'blackout', 'aria-hidden': 'true', text: seg.text.slice(words[i].start, words[j].end) }));
        pos = words[j].end;
        i = j + 1;
    }
    out.push(seg.text.slice(pos));
    return out;
}

/** Erase mode: every word is a toggle button. */
function eraseContent(seg, segIndex, onToggleWord) {
    const keep = new Set(seg.kept);
    const out = [];
    let pos = 0;
    wordSpans(seg.text).forEach((w, i) => {
        out.push(seg.text.slice(pos, w.start));
        const kept = keep.has(i);
        out.push(
            h('button', {
                type: 'button',
                class: `word${kept ? ' is-kept' : ''}`,
                'aria-pressed': String(kept),
                'data-seg': String(segIndex),
                'data-word': String(i),
                title: kept ? 'Kept: click to cover' : 'Covered: click to keep',
                text: w.text,
                onClick: () => onToggleWord(segIndex, i),
            }),
        );
        pos = w.end;
    });
    out.push(seg.text.slice(pos));
    return out;
}

function renderLegend(entry, marked) {
    const used = usedSources(entry);
    const legend = els.sourceLegend;
    legend.hidden = !marked;
    legend.replaceChildren(
        ...used.map((i) => h('li', {}, h('span', { class: `src src-${i % STYLE_COUNT}`, text: entry.sourceNames?.[i] ?? `Source ${i + 1}` }))),
    );
}

/**
 * Show a result entry ({ text, marks, kept, sourceNames, mode, seed, values, locked })
 * as lockable lines, optionally marked by source or blacked out.
 * handlers: { onToggleLock, onUnlockAll, onToggleWord, onSuggest, onShowAll, onCoverAll }
 * options:  { animate, announce, showSources, mode: 'view' | 'erase' }
 */
export function showResult(entry, handlers, { animate = true, announce = false, showSources = false, mode = 'view' } = {}) {
    const box = els.output;
    const apply = () => {
        const { segments } = segmentsWithMarks(entry);
        const locked = new Set(entry.locked ?? []);
        const erasing = mode === 'erase';
        const blacked = !!entry.kept;
        const mixed = usedSources(entry).length > 1;
        const marked = showSources && mixed && !blacked && !erasing;
        const names = entry.sourceNames ?? [];

        box.replaceChildren(
            ...segments.map((seg, i) => {
                let content;
                if (erasing) content = eraseContent(seg, i, handlers.onToggleWord);
                else if (blacked) content = blackoutContent(seg);
                else content = segmentContent(seg, names, marked);
                return h(
                    'div',
                    { class: `result-line${locked.has(i) ? ' is-locked' : ''}` },
                    erasing ? '' : lockButton(i, locked.has(i), seg.text, handlers.onToggleLock),
                    h('span', { class: 'result-line__text', dir: 'auto' }, ...content),
                );
            }),
        );
        box.classList.remove('is-empty', 'is-fading');
        box.classList.toggle('show-sources', marked);
        box.classList.toggle('is-erasing', erasing);
        if (blacked && !erasing) {
            const { kept, total } = keptStats(entry);
            box.setAttribute('aria-description', `Blackout: ${kept} of ${total} words kept.`);
        } else {
            box.removeAttribute('aria-description');
        }

        els.sourcesToggle.hidden = !mixed || blacked || erasing;
        els.sourcesToggle.setAttribute('aria-pressed', String(marked));
        els.sourcesToggle.textContent = marked ? 'Hide sources' : 'Show sources';
        els.eraseBtn.setAttribute('aria-pressed', String(erasing));
        els.eraseBtn.textContent = erasing ? 'Done blacking out' : blacked ? 'Edit blackout' : 'Black out';
        els.editBtn.hidden = erasing;
        renderLegend(entry, marked);

        els.resultMeta.textContent = describeEntry(entry);
        const { words } = countText(entry.text);
        els.resultCount.textContent = `${segments.length} line${segments.length === 1 ? '' : 's'} · ${words} word${words === 1 ? '' : 's'}`;
        renderFootHint(entry, handlers, mode);
        els.resultFoot.hidden = false;
        els.outputActions.hidden = erasing;
        if (announce) els.announcer.textContent = `New result, ${segments.length} lines: ${entry.text}`;
    };
    clearTimeout(fadeTimer);
    if (!animate || prefersReducedMotion()) return apply();
    box.classList.add('is-fading');
    fadeTimer = setTimeout(apply, FADE_MS);
}

/** Slide the masthead's red bar once (skipped when reduced motion is on). */
export function playMixAnimation() {
    if (prefersReducedMotion()) return;
    const bar = els.mastheadBar;
    bar.classList.remove('is-sliding');
    void bar.offsetWidth; // restart the animation
    bar.classList.add('is-sliding');
}

/** Copy text, with a fallback for browsers or contexts without the Clipboard API. Returns success. */
export async function writeClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
    }
}

/** Briefly swap a button's label (e.g. "Copied ✓"). */
export function flashLabel(button, text, ms = 1500) {
    const label = button.querySelector('span');
    const original = label.dataset.label || label.textContent;
    label.dataset.label = original;
    label.textContent = text;
    setTimeout(() => (label.textContent = original), ms);
}

export async function copyText(text) {
    if (await writeClipboard(text)) {
        flashLabel(els.copyBtn, 'Copied ✓');
        showStatus('Result copied to the clipboard.');
    } else {
        showStatus('Could not copy automatically. Select the result and copy it by hand.');
    }
}

/** Offer text as a file download. */
export function downloadFile(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
