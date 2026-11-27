import { els, h } from './dom.js';

let timer = null;

/**
 * Show a short message in the status line (a polite live region, so screen readers
 * announce it). Optionally with one action button, e.g. Undo.
 */
export function showStatus(message, { action, onAction, timeout = 4000 } = {}) {
    clearTimeout(timer);
    const el = els.status;
    el.replaceChildren(message);
    if (action) {
        el.append(
            h('button', {
                type: 'button',
                class: 'text-btn',
                text: action,
                onClick: () => {
                    clearStatus();
                    onAction();
                },
            }),
        );
    }
    if (timeout) timer = setTimeout(clearStatus, timeout);
}

export function clearStatus() {
    clearTimeout(timer);
    els.status.replaceChildren();
}
