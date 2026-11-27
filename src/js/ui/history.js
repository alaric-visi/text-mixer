import { els, h } from './dom.js';
import { getAlgorithm } from '../algorithms/index.js';
import { keptText } from '../lib/erasure.js';

/** One-line preview of a result: its lines joined with slashes. */
function preview(entry) {
    return keptText(entry).split('\n').filter(Boolean).join(' / ') || '(all blacked out)';
}

/**
 * Render the history list. Entries keep their full text, mode, settings and seed;
 * onRestore(entry) is called when one is clicked.
 */
export function renderHistory(history, onRestore) {
    els.historySection.hidden = history.length === 0;
    els.historyList.replaceChildren(
        ...history.map((entry, i) =>
            h(
                'li',
                {},
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'history__item',
                        title: 'Restore this result and its settings',
                        onClick: () => onRestore(entry),
                    },
                    h('span', { class: 'history__num', text: String(i + 1).padStart(2, '0') }),
                    h('span', { class: 'history__text', text: preview(entry) }),
                    h('span', {
                        class: 'history__meta',
                        text: `${getAlgorithm(entry.mode)?.label ?? ''}${entry.kept && entry.mode !== 'blackout' ? ' · blackout' : ''}${entry.edited ? ' · edited' : ''} · ${entry.seed}`,
                    }),
                ),
            ),
        ),
    );
}
