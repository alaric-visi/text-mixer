import { els } from './dom.js';

/** Show the seed and lock state. */
export function showSeed(seed, locked) {
    if (document.activeElement !== els.seedInput) els.seedInput.value = String(seed);
    els.seedLock.setAttribute('aria-pressed', String(locked));
    els.seedLock.setAttribute('aria-label', locked ? 'Unlock seed' : 'Lock seed');
    els.seedLock.title = locked ? 'Seed locked: Mix repeats the same result' : 'Seed unlocked: every Mix is different';
}

/**
 * Wire the seed controls.
 *   onType(seed)   – the user typed a valid seed
 *   onToggleLock() – lock button pressed
 *   onNew()        – "New seed" pressed
 */
export function initSeed({ onType, onToggleLock, onNew }) {
    els.seedInput.addEventListener('input', () => {
        const digits = els.seedInput.value.replace(/\D/g, '').slice(0, 9);
        if (digits !== els.seedInput.value) els.seedInput.value = digits;
        if (digits) onType(Number(digits));
    });
    els.seedLock.addEventListener('click', onToggleLock);
    els.newSeed.addEventListener('click', onNew);
}
