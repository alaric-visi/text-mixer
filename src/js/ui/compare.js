import { els, h } from './dom.js';
import { keptText } from '../lib/erasure.js';

let handlers = { onKeep() {}, onMore() {} };

/** Wire the Compare dialog once. handlers: onKeep(entry), onMore() */
export function initCompare(h_) {
    handlers = h_;
    els.compareMore.addEventListener('click', () => handlers.onMore());
    els.compareDialog.addEventListener('click', (e) => {
        if (e.target === els.compareDialog) els.compareDialog.close();
    });
}

/** Show variants (result entries) side by side, each with a "Keep this one" button. */
export function showVariants(variants) {
    els.compareGrid.replaceChildren(
        ...variants.map((entry, i) =>
            h(
                'article',
                { class: 'variant', 'aria-labelledby': `variant-${i}` },
                h('h3', { class: 'label variant__head', id: `variant-${i}`, text: `Variant ${i + 1} · seed ${entry.seed}` }),
                h(
                    'div',
                    { class: 'variant__text', tabindex: '0', 'aria-label': `Variant ${i + 1} text` },
                    ...(keptText(entry) || '(everything blacked out)').split('\n').map((line) => h('div', { class: 'variant__line', dir: 'auto', text: line })),
                ),
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'action-btn action-btn--solid',
                        onClick: () => {
                            els.compareDialog.close();
                            handlers.onKeep(entry);
                        },
                    },
                    h('span', { text: 'Keep this one' }),
                ),
            ),
        ),
    );
    if (!els.compareDialog.open) els.compareDialog.showModal();
    els.compareGrid.querySelector('.variant__text')?.focus();
}
