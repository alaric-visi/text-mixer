import { els, h, dismissable } from './dom.js';
import { ALGORITHMS, getAlgorithm } from '../algorithms/index.js';
import { BUILTIN_PRESETS, describePreset } from '../lib/presets.js';

const MAX_STEPS = 3;

/**
 * Further steps: up to three methods run on the result in turn.
 * handlers: onChange(index, id), onRemove(index), onAdd()
 */
export function renderSteps(mode, steps, handlers) {
    els.stepList.replaceChildren(
        ...steps.map((id, i) => {
            const selectId = `step-${i}`;
            const select = h(
                'select',
                { id: selectId, class: 'field field--select', 'aria-describedby': 'thenNote' },
                ...ALGORITHMS.map((a) => h('option', { value: a.id, text: a.label })),
            );
            select.value = id;
            select.addEventListener('change', () => handlers.onChange(i, select.value));
            const remove = h('button', {
                type: 'button',
                class: 'icon-btn source-card__remove',
                'aria-label': `Remove step ${i + 2}`,
                title: 'Remove this step',
                onClick: () => handlers.onRemove(i),
            });
            remove.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>';
            return h('div', { class: 'step' }, h('label', { class: 'step__label', for: selectId, text: i === 0 ? 'Then' : 'And then' }), select, remove);
        }),
    );
    els.addStep.hidden = steps.length >= MAX_STEPS;
    els.addStep.textContent = steps.length ? '+ Add another step' : '+ Add a step';
    describeSteps(mode, steps);
}

function describeSteps(mode, steps) {
    if (!steps.length) {
        els.thenNote.textContent = 'Optional. Run more methods on the result in turn — for example Cut-up, then Line shuffle.';
        return;
    }
    const names = [mode, ...steps].map((id) => getAlgorithm(id).label);
    els.thenNote.textContent = `${names.join(' → ')}. Each step uses the settings you last chose for that method.`;
}

/**
 * Presets menu: built-in presets, the person's own (deletable), and a form to
 * save the current settings. handlers: onApply(preset), onDelete(id), onSave(name)
 */
export function renderPresets(own, handlers) {
    const item = (p, deletable) =>
        h(
            'li',
            { class: 'presets__item' },
            h(
                'button',
                { type: 'button', class: 'presets__apply', onClick: () => handlers.onApply(p) },
                p.name,
                h('span', { class: 'examples__note', text: describePreset(p) }),
            ),
            deletable
                ? h('button', {
                      type: 'button',
                      class: 'presets__delete',
                      'aria-label': `Delete preset ${p.name}`,
                      title: 'Delete this preset',
                      text: '×',
                      onClick: () => handlers.onDelete(p.id),
                  })
                : '',
        );
    els.presetList.replaceChildren(
        ...(own.length ? [h('li', { class: 'presets__group', text: 'Yours' }), ...own.map((p) => item(p, true))] : []),
        h('li', { class: 'presets__group', text: 'Starters' }),
        ...BUILTIN_PRESETS.map((p) => item(p, false)),
    );
}

export function initPresetsMenu(onSave) {
    dismissable(els.presetsMenu);
    els.presetSave.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = els.presetName.value.trim();
        if (!name) {
            els.presetName.focus();
            return;
        }
        onSave(name);
        els.presetName.value = '';
    });
}
