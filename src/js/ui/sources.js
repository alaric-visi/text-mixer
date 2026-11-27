import { els, h, dismissable } from './dom.js';
import { countText } from '../lib/text.js';
import { MAX_SOURCES } from '../lib/sources.js';
import { EXAMPLES } from '../examples.js';
import { showStatus } from './status.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function countLabel(text) {
    if (!text.trim()) return 'Empty';
    const { lines, words, chars } = countText(text);
    return `${plural(lines, 'line')} · ${plural(words, 'word')} · ${plural(chars, 'character')}`;
}

/**
 * Render the source cards.
 * With one source the card is just a text field (as before). With several,
 * each card also has a name, a weight slider and a remove button.
 *
 * handlers: onText(id, text), onName(id, name), onWeight(id, weight),
 *           onRemove(id), onFile(id, text, filename)
 */
export function renderSources(sources, handlers) {
    const many = sources.length > 1;
    els.sourceHeading.textContent = many ? 'Sources' : 'Source';
    els.addSource.hidden = sources.length >= MAX_SOURCES;

    els.sourceList.replaceChildren(
        ...sources.map((source, i) => {
            const key = source.id;
            const textId = i === 0 ? 'inputText' : `text-${key}`;
            const count = h('span', { class: 'source-card__count', text: countLabel(source.text) });

            const textarea = h('textarea', {
                id: textId,
                class: 'field field--source',
                spellcheck: 'false',
                dir: 'auto',
                placeholder:
                    i === 0 ? 'Paste or type any text — a paragraph, a poem, a letter, anything…' : 'Paste or type another text to mix with the first…',
            });
            textarea.value = source.text;
            textarea.addEventListener('input', () => {
                count.textContent = countLabel(textarea.value);
                textarea.classList.remove('is-invalid');
                textarea.removeAttribute('aria-invalid');
                handlers.onText(key, textarea.value);
            });
            acceptDroppedFiles(textarea, (text, name) => handlers.onFile(key, text, name));

            const card = h('div', { class: 'source-card', 'data-id': key });
            if (many) {
                const nameInput = h('input', {
                    type: 'text',
                    id: `name-${key}`,
                    class: 'source-card__name',
                    maxlength: '40',
                    autocomplete: 'off',
                    'aria-label': `Name of source ${i + 1}`,
                });
                nameInput.value = source.name;
                nameInput.addEventListener('input', () => handlers.onName(key, nameInput.value));
                nameInput.addEventListener('blur', () => {
                    if (!nameInput.value.trim()) {
                        nameInput.value = `Source ${i + 1}`;
                        handlers.onName(key, nameInput.value);
                    }
                });

                const weightOut = h('span', { class: 'param__value', 'aria-hidden': 'true', text: String(source.weight) });
                const weight = h('input', {
                    type: 'range',
                    id: `weight-${key}`,
                    min: '0',
                    max: '100',
                    step: '5',
                    'aria-valuetext': source.weight === 0 ? 'muted' : String(source.weight),
                });
                weight.value = source.weight;
                weight.addEventListener('input', () => {
                    const v = Number(weight.value);
                    weightOut.textContent = v === 0 ? 'off' : String(v);
                    weight.setAttribute('aria-valuetext', v === 0 ? 'muted' : String(v));
                    card.classList.toggle('is-muted', v === 0);
                    handlers.onWeight(key, v);
                });
                if (source.weight === 0) {
                    weightOut.textContent = 'off';
                    card.classList.add('is-muted');
                }

                const remove = h('button', {
                    type: 'button',
                    class: 'icon-btn source-card__remove',
                    'aria-label': `Remove ${source.name}`,
                    title: 'Remove this source',
                    onClick: () => handlers.onRemove(key),
                });
                remove.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>';

                card.append(
                    h(
                        'div',
                        { class: 'source-card__head' },
                        nameInput,
                        h('div', { class: 'source-card__weight' }, h('label', { class: 'label', for: `weight-${key}`, text: 'Weight' }), weight, weightOut),
                        remove,
                    ),
                );
                textarea.setAttribute('aria-labelledby', `name-${key}`);
            } else {
                card.append(h('label', { class: 'sr-only', for: textId, text: 'Your text' }));
            }
            card.append(textarea, h('div', { class: 'meta-row' }, count, i === 0 ? h('span', { text: 'or drop a .txt file' }) : ''));
            return card;
        }),
    );
}

/** Focus a card's text field (e.g. after adding it). */
export function focusSource(id) {
    els.sourceList.querySelector(`[data-id="${id}"] textarea`)?.focus();
}

/** Outline the empty fields and explain, when Mix is pressed with nothing to mix. */
export function flagEmptyInput(sources) {
    const fields = [...els.sourceList.querySelectorAll('textarea')];
    fields.forEach((ta, i) => {
        if (!sources[i]?.text.trim()) {
            ta.classList.add('is-invalid');
            ta.setAttribute('aria-invalid', 'true');
        }
    });
    (fields.find((ta) => ta.classList.contains('is-invalid')) ?? fields[0])?.focus();
    showStatus(
        sources.some((s) => s.text.trim())
            ? 'Every source with text is set to weight 0. Turn one up to mix.'
            : 'Add some text to the Source first, or try an example.',
    );
}

/** "Try an example" menu. onPick(example) is called with the chosen example. */
export function initExamples(onPick) {
    const menu = els.examples;
    els.examplesList.replaceChildren(
        ...EXAMPLES.map((ex) =>
            h(
                'li',
                {},
                h(
                    'button',
                    {
                        type: 'button',
                        onClick: () => {
                            menu.open = false;
                            onPick(ex);
                        },
                    },
                    ex.title,
                    h('span', { class: 'examples__note', text: ex.note }),
                ),
            ),
        ),
    );
    dismissable(menu);
}

/** Accept a dropped .txt or .md file onto a text field. */
function acceptDroppedFiles(ta, onText) {
    const isText = (file) => file.type.startsWith('text/') || /\.(txt|md|markdown)$/i.test(file.name);

    ta.addEventListener('dragover', (e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        ta.classList.add('is-dragover');
    });
    ta.addEventListener('dragleave', () => ta.classList.remove('is-dragover'));
    ta.addEventListener('drop', async (e) => {
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        e.preventDefault();
        ta.classList.remove('is-dragover');
        if (!isText(file)) {
            showStatus('Only plain-text files (.txt or .md) can be dropped here.');
            return;
        }
        if (file.size > 2_000_000) {
            showStatus('That file is over 2 MB. Try a shorter extract.');
            return;
        }
        onText(await file.text(), file.name);
    });
}
