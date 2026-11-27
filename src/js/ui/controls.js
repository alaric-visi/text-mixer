import { ALGORITHMS, getAlgorithm } from '../algorithms/index.js';
import { els, h } from './dom.js';

/**
 * Method picker: an ARIA radiogroup. Only the selected option is in the tab order;
 * arrow keys, Home and End move the selection.
 */
export function renderModes(activeId, onSelect) {
    const group = els.modeGroup;
    const options = ALGORITHMS.map((algorithm) =>
        h('button', {
            type: 'button',
            role: 'radio',
            class: 'segmented__option',
            'data-mode': algorithm.id,
            'aria-checked': String(algorithm.id === activeId),
            tabindex: algorithm.id === activeId ? '0' : '-1',
            text: algorithm.label,
            onClick: () => onSelect(algorithm.id),
        }),
    );
    group.replaceChildren(...options);

    group.addEventListener('keydown', (e) => {
        const current = options.findIndex((o) => o.getAttribute('aria-checked') === 'true');
        const last = options.length - 1;
        const next = {
            ArrowRight: current === last ? 0 : current + 1,
            ArrowDown: current === last ? 0 : current + 1,
            ArrowLeft: current === 0 ? last : current - 1,
            ArrowUp: current === 0 ? last : current - 1,
            Home: 0,
            End: last,
        }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        onSelect(options[next].dataset.mode);
        options[next].focus();
    });
}

/** Reflect the selected mode in the picker and the description line. */
export function showMode(id) {
    for (const option of els.modeGroup.children) {
        const selected = option.dataset.mode === id;
        option.setAttribute('aria-checked', String(selected));
        option.tabIndex = selected ? 0 : -1;
    }
    const algorithm = getAlgorithm(id);
    els.methodDesc.replaceChildren(
        h('strong', { text: `${algorithm.name}.` }),
        ` ${algorithm.description} `,
        h('a', { href: `about.html#${id}`, class: 'method-desc__more', text: 'History' }),
    );
}

/**
 * Render the sliders the mode uses, with the current values.
 * onChange(key, value) fires as a slider moves.
 */
export function renderParams(id, values, onChange) {
    const algorithm = getAlgorithm(id);
    const rows = Object.entries(algorithm.params).map(([key, spec]) => {
        const inputId = `param-${key}`;
        const readout = h('span', { class: 'param__value', text: spec.format(values[key]), 'aria-hidden': 'true' });
        const input = h('input', {
            type: 'range',
            id: inputId,
            min: spec.min,
            max: spec.max,
            step: spec.step,
            'aria-valuetext': spec.format(values[key]),
        });
        input.value = values[key];
        input.addEventListener('input', () => {
            const v = Number(input.value);
            readout.textContent = spec.format(v);
            input.setAttribute('aria-valuetext', spec.format(v));
            onChange(key, v);
        });
        return h('div', { class: 'param' }, h('div', { class: 'param__head' }, h('label', { class: 'label', for: inputId, text: spec.label }), readout), input);
    });
    els.params.replaceChildren(...rows);
}
