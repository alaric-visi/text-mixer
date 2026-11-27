/**
 * Entry point: owns the app's actions and wires the UI modules together.
 * No algorithm logic lives here.
 */
import { getAlgorithm, needsNouns } from './algorithms/index.js';
import { runChain } from './lib/chain.js';
import { cleanPreset } from './lib/presets.js';
import { mulberry32 } from './lib/random.js';
import { normalizeSources, stanzasIfSingle, MAX_SOURCES } from './lib/sources.js';
import { getWords, getLines, graphemes } from './lib/text.js';
import { lipogram, lipogramStats, normalizeLetters } from './lib/constraints.js';
import { segmentWordCounts, suggestKept, toggleKept, keptText, keepAll, keepNone } from './lib/erasure.js';
import { applyEdit } from './lib/edit.js';
import { remapResult } from './lib/builder.js';
import { mergeLockedResult } from './lib/segments.js';
import { encodeRecipe, decodeRecipe } from './lib/recipe.js';
import { toMarkdown, toPlainText, fileStem } from './lib/export.js';
import { state, valuesFor, setValue, randomSeed, newSource, stepsOf, HISTORY_LIMIT } from './state.js';
import { loadState, saveState, saveNow } from './storage.js';
import { els, dismissable } from './ui/dom.js';
import { renderModes, showMode, renderParams } from './ui/controls.js';
import { renderSources, focusSource, flagEmptyInput, initExamples } from './ui/sources.js';
import { showSeed, initSeed } from './ui/seed.js';
import { showResult, playMixAnimation, copyText, writeClipboard, flashLabel, downloadFile } from './ui/output.js';
import { renderHistory } from './ui/history.js';
import { showStatus, clearStatus } from './ui/status.js';
import { initPoster, openPoster } from './ui/poster.js';
import { renderSteps, renderPresets, initPresetsMenu } from './ui/chain.js';
import { loadNouns } from './ui/nouns.js';
import { initCompare, showVariants } from './ui/compare.js';

let currentEntry = null;
/** What the result panel is doing: 'view', 'edit' (text editor open) or 'erase' (blacking out). */
let resultMode = 'view';

const resultHandlers = {
    onToggleLock: toggleLock,
    onUnlockAll: unlockAll,
    onToggleWord: toggleWord,
    onSuggest: () => setKept(suggestFor(currentEntry, Math.random), 'New suggestion.'),
    onShowAll: () => setKept(keepAll(segmentWordCounts(currentEntry.text)), 'Every word is showing.'),
    onCoverAll: () => setKept(keepNone(segmentWordCounts(currentEntry.text)), 'Every word is covered. Click words to bring them back.'),
};

function show(entry, options = {}) {
    showResult(entry, resultHandlers, { showSources: state.showSources, mode: resultMode === 'erase' ? 'erase' : 'view', ...options });
}

/** Replace the current entry (after an edit), keeping its place in history. */
function replaceCurrent(entry) {
    const i = state.history.indexOf(currentEntry);
    if (i !== -1) state.history[i] = entry;
    currentEntry = entry;
    renderHistory(state.history, restoreEntry);
}

// ---------- Sources ----------

const sourceHandlers = {
    onText(id, text) {
        findSource(id).text = text;
        updateAvoidNote();
        updateMethodHint();
        saveState();
    },
    onName(id, name) {
        findSource(id).name = name;
        saveState();
    },
    onWeight(id, weight) {
        findSource(id).weight = weight;
        updateAvoidNote();
        saveState();
    },
    onRemove: removeSource,
    onFile(id, text, filename) {
        findSource(id).text = text;
        drawSources();
        focusSource(id);
        showStatus(`Loaded ${filename}.`);
        saveState();
    },
};

const findSource = (id) => state.sources.find((s) => s.id === id);

function drawSources() {
    renderSources(state.sources, sourceHandlers);
    updateAvoidNote();
    updateMethodHint();
}

// ---------- Short-text hints ----------

let hintTimer = null;
/** Warn when the sources are too short (or too few) for the chosen method to do much. */
function updateMethodHint() {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
        const sources = normalizeSources(state.sources);
        const all = sources.map((s) => s.text).join('\n');
        let hint = '';
        if (all.trim()) {
            if (state.mode === 'markov' && getWords(all).length < 60) {
                hint =
                    'Words works best with a few hundred words or more. With a short text it mostly repeats it — try Letters, Cut-up or Word shuffle, or add another source.';
            } else if (state.mode === 'char-ngram' && graphemes(all).length < 400) {
                hint = 'Letters works best with a few paragraphs or more. With a short text, lower the Memory to get more invention.';
            } else if (state.mode === 'cento' && stanzasIfSingle(sources).length < 2) {
                hint = 'Cento alternates between sources. Add another source, or separate stanzas with a blank line.';
            } else if (state.mode === 'fold-in' && stanzasIfSingle(sources).length < 2 && getLines(all).length < 2) {
                hint = 'Fold-in needs at least two lines (or two sources) to fold together.';
            }
        }
        els.methodHint.textContent = hint;
        els.methodHint.hidden = !hint;
    }, 200);
}

// ---------- Lipogram ----------

let avoidTimer = null;
/** Explain what the lipogram will do to the current sources. */
function updateAvoidNote() {
    clearTimeout(avoidTimer);
    avoidTimer = setTimeout(() => {
        const note = els.avoidNote;
        if (!state.avoid) {
            note.textContent = 'Optional. Type one or more letters to write without them — as Georges Perec wrote a whole novel without “e”.';
            return;
        }
        const text = normalizeSources(state.sources)
            .map((s) => s.text)
            .join('\n');
        const { removed, total } = lipogramStats(text, state.avoid);
        const letters = [...state.avoid].map((l) => `“${l}”`).join(', ');
        if (total === 0) note.textContent = `Leaving out words with ${letters}.`;
        else if (removed === total) note.textContent = `Every word contains ${letters}, so nothing would be left to mix.`;
        else note.textContent = `Leaves out ${removed} of ${total} words (${Math.round((removed / total) * 100)}%) containing ${letters}.`;
    }, 150);
}

function initLipogram() {
    const input = els.avoidInput;
    input.value = state.avoid;
    input.addEventListener('input', () => {
        state.avoid = normalizeLetters(input.value);
        updateAvoidNote();
        saveState();
    });
    input.addEventListener('blur', () => {
        input.value = state.avoid;
    });
}

function addSource() {
    if (state.sources.length >= MAX_SOURCES) return;
    const source = newSource(state.sources);
    state.sources.push(source);
    drawSources();
    focusSource(source.id);
    saveState();
}

function removeSource(id) {
    const index = state.sources.findIndex((s) => s.id === id);
    if (index === -1) return;
    const previous = state.sources.map((s) => ({ ...s }));
    const [removed] = state.sources.splice(index, 1);
    drawSources();
    focusSource(state.sources[Math.max(0, index - 1)].id);
    saveState();
    showStatus(`Removed “${removed.name}”.`, {
        action: 'Undo',
        timeout: 10000,
        onAction: () => replaceSources(previous, 'Source restored.'),
    });
}

/** Replace all source cards (examples, "Use as input", undo). */
function replaceSources(sources, message) {
    state.sources = sources;
    drawSources();
    saveState();
    if (message) showStatus(message);
}

// ---------- Method and settings ----------

function selectMode(id) {
    if (id === state.mode) return;
    state.mode = id;
    showMode(id);
    renderParams(id, valuesFor(id), onParamChange);
    drawSteps();
    updateMethodHint();
    saveState();
}

function onParamChange(key, value) {
    setValue(state.mode, key, value);
    saveState();
}

// ---------- Mixing ----------

/**
 * Line up a fresh result's source numbers with the current result's, so marks
 * from both mean the same thing after locked lines are merged.
 */
function alignSources(oldNames, freshNames, fresh) {
    const names = oldNames.slice();
    const map = freshNames.map((name) => {
        const i = names.indexOf(name);
        if (i !== -1) return i;
        names.push(name);
        return names.length - 1;
    });
    return { names, fresh: remapResult(fresh, map) };
}

/**
 * Mix the sources. A new seed is rolled first unless the seed is locked.
 * If lines of the current result are locked, they stay in place and only
 * the other lines are replaced.
 */
/** The sources to mix, after the lipogram. Shows a message and returns null if there are none. */
function sourcesToMix() {
    let sources = normalizeSources(state.sources);
    if (sources.length === 0) {
        flagEmptyInput(state.sources);
        return null;
    }
    if (state.avoid) {
        sources = sources.map((s) => ({ ...s, text: lipogram(s.text, state.avoid) })).filter((s) => s.text.replace(/-{3,}/g, '').trim());
        if (sources.length === 0) {
            showStatus(`Every word in your sources contains one of the left-out letters (${state.avoid}), so there is nothing to mix.`);
            els.avoidInput.focus();
            return null;
        }
    }
    return sources;
}

/**
 * Make a result entry for a seed with the current settings. If lines of the
 * current result are locked, they stay in place and only the others change.
 * Pure apart from reading state: nothing is shown or saved.
 */
function generate(sources, seed) {
    const values = valuesFor(state.mode);
    const steps = state.steps.map((id) => ({ mode: id, values: valuesFor(id) }));
    let result = runChain({ mode: state.mode, values, steps, avoid: state.avoid }, sources, mulberry32(seed));
    let sourceNames = [...sources.map((s) => s.name), ...(result.extraSources ?? [])];
    let locked = [];

    if (currentEntry?.locked?.length) {
        const aligned = alignSources(currentEntry.sourceNames ?? [], sourceNames, result);
        result = mergeLockedResult(currentEntry, currentEntry.locked, { ...aligned.fresh, kept: result.kept ?? null });
        sourceNames = aligned.names;
        locked = currentEntry.locked.slice();
    }

    return {
        text: result.text,
        marks: result.marks,
        kept: result.kept ?? null,
        sourceNames,
        mode: state.mode,
        seed,
        values,
        steps,
        locked,
        avoid: state.avoid,
    };
}

/** Make an entry the current result, add it to history and show it. */
function adopt(entry, { announce = true } = {}) {
    currentEntry = entry;
    state.history = [entry, ...state.history].slice(0, HISTORY_LIMIT);
    renderHistory(state.history, restoreEntry);
    show(entry, { announce });
    playMixAnimation();
    saveNow();
}

/**
 * Mix the sources. A new seed is rolled first unless the seed is locked.
 */
/** Load the N+7 noun list first if the current method or steps need it. Returns false on failure. */
async function ensureNouns() {
    if (!needsNouns([state.mode, ...state.steps])) return true;
    try {
        await loadNouns();
        return true;
    } catch {
        showStatus('Could not load the N+7 word list. Check your connection and try again.');
        return false;
    }
}

async function doMix() {
    if (resultMode === 'edit') finishEdit();
    resultMode = 'view';
    const sources = sourcesToMix();
    if (!sources) return;
    if (!(await ensureNouns())) return;
    clearStatus();
    if (!state.seedLocked) state.seed = randomSeed();
    showSeed(state.seed, state.seedLocked);
    adopt(generate(sources, state.seed));
}

// ---------- Compare ----------

async function compareVariants() {
    if (resultMode === 'edit') cancelEdit();
    if (resultMode === 'erase') stopErase();
    const sources = sourcesToMix();
    if (!sources) return;
    if (!(await ensureNouns())) return;
    const variants = [];
    const seeds = new Set();
    while (variants.length < 4) {
        const seed = randomSeed();
        if (seeds.has(seed)) continue;
        seeds.add(seed);
        variants.push(generate(sources, seed));
    }
    showVariants(variants);
}

function keepVariant(entry) {
    state.seed = entry.seed;
    showSeed(state.seed, state.seedLocked);
    adopt(entry);
    showStatus(`Kept the variant with seed ${entry.seed}.`);
}

// ---------- Then (second step) and presets ----------

const stepHandlers = {
    onChange(i, id) {
        state.steps[i] = id;
        drawSteps();
        saveState();
    },
    onRemove(i) {
        state.steps.splice(i, 1);
        drawSteps();
        (els.stepList.querySelectorAll('select')[Math.max(0, i - 1)] ?? els.addStep).focus();
        saveState();
    },
    onAdd() {
        if (state.steps.length >= 3) return;
        // Suggest a method that differs from the one before it.
        const previous = state.steps[state.steps.length - 1] ?? state.mode;
        state.steps.push(previous === 'line-shuffle' ? 'cut-up' : 'line-shuffle');
        drawSteps();
        [...els.stepList.querySelectorAll('select')].pop()?.focus();
        saveState();
    },
};

function drawSteps() {
    renderSteps(state.mode, state.steps, stepHandlers);
}

function applyPreset(preset) {
    const p = cleanPreset(preset);
    if (!p) return;
    els.presetsMenu.open = false;
    state.mode = p.mode;
    state.values[p.mode] = { ...p.values };
    for (const step of p.steps) state.values[step.mode] = { ...step.values };
    state.steps = p.steps.map((step) => step.mode);
    state.avoid = p.avoid;
    els.avoidInput.value = state.avoid;
    showMode(state.mode);
    renderParams(state.mode, valuesFor(state.mode), onParamChange);
    drawSteps();
    updateAvoidNote();
    updateMethodHint();
    saveState();
    showStatus(`Preset “${p.name}” applied. Press Mix it up.`);
    els.mixBtn.focus();
}

function savePreset(name) {
    const p = cleanPreset({
        id: `p${Date.now().toString(36)}`,
        name,
        mode: state.mode,
        values: valuesFor(state.mode),
        steps: state.steps.map((id) => ({ mode: id, values: valuesFor(id) })),
        avoid: state.avoid,
    });
    state.presets = [p, ...state.presets.filter((x) => x.name !== p.name)].slice(0, 30);
    drawPresets();
    saveState();
    showStatus(`Saved preset “${p.name}”.`);
}

function deletePreset(id) {
    const previous = state.presets.slice();
    const gone = state.presets.find((p) => p.id === id);
    state.presets = state.presets.filter((p) => p.id !== id);
    drawPresets();
    saveState();
    showStatus(`Deleted preset “${gone?.name ?? ''}”.`, {
        action: 'Undo',
        timeout: 10000,
        onAction: () => {
            state.presets = previous;
            drawPresets();
            saveState();
        },
    });
}

function drawPresets() {
    renderPresets(state.presets, { onApply: applyPreset, onDelete: deletePreset, onSave: savePreset });
}

function toggleLock(index) {
    if (!currentEntry) return;
    const locked = new Set(currentEntry.locked ?? []);
    if (locked.has(index)) locked.delete(index);
    else locked.add(index);
    currentEntry.locked = [...locked].sort((a, b) => a - b);
    show(currentEntry, { animate: false });
    // Keep keyboard focus on the same lock after re-rendering.
    els.output.querySelectorAll('.lock-toggle')[index]?.focus();
    saveState();
}

function unlockAll() {
    if (!currentEntry) return;
    currentEntry.locked = [];
    show(currentEntry, { animate: false });
    showStatus('All lines unlocked.');
    saveState();
}

// ---------- Edit in place ----------

function startEdit() {
    if (!currentEntry) return;
    if (resultMode === 'erase') stopErase();
    resultMode = 'edit';
    els.editorText.value = currentEntry.text;
    setEditorVisible(true);
    els.editorText.focus();
}

function setEditorVisible(on) {
    els.resultEditor.hidden = !on;
    els.output.hidden = on;
    els.resultFoot.hidden = on;
    els.outputActions.hidden = on;
    els.sourceLegend.hidden = on || els.sourceLegend.hidden;
}

function finishEdit() {
    if (resultMode !== 'edit') return;
    resultMode = 'view';
    setEditorVisible(false);
    const previous = currentEntry;
    const edited = applyEdit(currentEntry, els.editorText.value);
    if (edited === previous) {
        show(currentEntry, { animate: false });
        els.editBtn.focus();
        return;
    }
    if (!edited.text.trim()) {
        show(currentEntry, { animate: false });
        showStatus('The result can’t be empty, so the edit was not kept.');
        return;
    }
    replaceCurrent(edited);
    show(currentEntry, { animate: false });
    els.editBtn.focus();
    saveState();
    showStatus('Edited. Unchanged lines kept their sources, locks and blackout.', {
        action: 'Undo',
        timeout: 10000,
        onAction: () => {
            replaceCurrent(previous);
            show(currentEntry, { animate: false });
            saveState();
        },
    });
}

function cancelEdit() {
    if (resultMode !== 'edit') return;
    resultMode = 'view';
    setEditorVisible(false);
    show(currentEntry, { animate: false });
    els.editBtn.focus();
}

// ---------- Blackout ----------

/** A suggested blackout for an entry: about 15% of words, in short phrases. */
function suggestFor(entry, rng) {
    return suggestKept(segmentWordCounts(entry.text), { keep: 0.15, maxRun: 3 }, rng);
}

function toggleErase() {
    if (!currentEntry) return;
    if (resultMode === 'erase') {
        stopErase();
        return;
    }
    if (resultMode === 'edit') cancelEdit();
    resultMode = 'erase';
    if (!currentEntry.kept) currentEntry.kept = suggestFor(currentEntry, mulberry32(currentEntry.seed));
    show(currentEntry, { animate: false });
    els.output.querySelector('.word')?.focus();
    saveState();
}

function stopErase() {
    resultMode = 'view';
    const counts = segmentWordCounts(currentEntry.text);
    // Every word showing means no blackout at all.
    if (currentEntry.kept && currentEntry.kept.every((ws, i) => ws.length === counts[i])) currentEntry.kept = null;
    renderHistory(state.history, restoreEntry);
    show(currentEntry, { animate: false });
    els.eraseBtn.focus();
    saveState();
}

function toggleWord(seg, word) {
    currentEntry.kept = toggleKept(currentEntry.kept, seg, word);
    show(currentEntry, { animate: false });
    els.output.querySelector(`.word[data-seg="${seg}"][data-word="${word}"]`)?.focus();
    saveState();
}

function setKept(kept, message) {
    currentEntry.kept = kept;
    show(currentEntry, { animate: false });
    showStatus(message);
    saveState();
}

function toggleSourceMarks() {
    state.showSources = !state.showSources;
    if (currentEntry) show(currentEntry, { animate: false });
    els.sourcesToggle.focus();
    saveState();
}

function restoreEntry(entry) {
    if (resultMode === 'edit') cancelEdit();
    resultMode = 'view';
    currentEntry = entry;
    if (entry.mode !== state.mode) {
        state.mode = entry.mode;
        showMode(entry.mode);
        updateMethodHint();
    }
    state.values[entry.mode] = { ...entry.values };
    renderParams(entry.mode, valuesFor(entry.mode), onParamChange);
    state.seed = entry.seed;
    showSeed(state.seed, state.seedLocked);
    state.avoid = entry.avoid ?? '';
    els.avoidInput.value = state.avoid;
    updateAvoidNote();
    const steps = stepsOf(entry);
    for (const step of steps) state.values[step.mode] = { ...valuesFor(step.mode), ...step.values };
    state.steps = steps.map((step) => step.mode);
    drawSteps();
    show(entry);
    showStatus('Restored that result and its settings.');
    saveState();
}

// ---------- Result actions ----------

function useResultAsInput() {
    if (!currentEntry) return;
    const previous = state.sources.map((s) => ({ ...s }));
    replaceSources([newSource([], keptText(currentEntry))]);
    showStatus('Result moved to Source.', {
        action: 'Undo',
        timeout: 10000,
        onAction: () => replaceSources(previous, 'Sources restored.'),
    });
}

function loadExample(example) {
    const parts = example.text.split(/\n[ \t]*-{3,}[ \t]*\n/);
    const sources = [];
    parts.forEach((text) => {
        const source = newSource(sources, text.trim());
        if (example.sourceNames?.[sources.length]) source.name = example.sourceNames[sources.length];
        sources.push(source);
    });
    replaceSources(sources);
    if (example.mode) selectMode(example.mode);
    if (example.values) {
        state.values[state.mode] = { ...valuesFor(state.mode), ...example.values };
        renderParams(state.mode, valuesFor(state.mode), onParamChange);
    }
    showStatus(`Loaded “${example.title}”. Press Mix it up.`);
    els.mixBtn.focus();
}

function saveAs(format) {
    if (!currentEntry) return;
    const stem = fileStem(currentEntry);
    if (format === 'md') downloadFile(`${stem}.md`, toMarkdown(currentEntry), 'text/markdown');
    else downloadFile(`${stem}.txt`, toPlainText(currentEntry), 'text/plain');
    showStatus(`Saved ${stem}.${format}.`);
}

async function shareRecipe() {
    const recipe = {
        ...(currentEntry ?? { mode: state.mode, values: valuesFor(state.mode), seed: state.seed, avoid: state.avoid }),
        steps: currentEntry ? stepsOf(currentEntry) : state.steps.map((id) => ({ mode: id, values: valuesFor(id) })),
        weights: state.sources.map((s) => s.weight),
    };
    const url = `${location.origin}${location.pathname}${encodeRecipe(recipe)}`;
    if (await writeClipboard(url)) {
        flashLabel(els.shareBtn, 'Link copied ✓');
        showStatus('Recipe link copied. It holds the method, settings and seed — not your text.');
    } else {
        showStatus(`Copy this recipe link: ${url}`, { timeout: 0 });
    }
}

/**
 * If the page was opened from a recipe link, apply it (and tidy the address bar).
 * A plain "#method=cut-up" link (from the About page) just picks the method.
 */
function applyRecipeFromUrl() {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (!params.has('recipe') && getAlgorithm(params.get('method'))) {
        state.mode = params.get('method');
        history.replaceState(null, '', location.pathname + location.search);
        return;
    }
    const recipe = decodeRecipe(location.hash);
    if (!recipe) return;
    state.mode = recipe.mode;
    state.values[recipe.mode] = recipe.values;
    state.seed = recipe.seed;
    state.seedLocked = true;
    state.avoid = recipe.avoid;
    for (const step of recipe.steps) state.values[step.mode] = step.values;
    state.steps = recipe.steps.map((step) => step.mode);
    // Weights: make sure there are enough source cards, then set them in order.
    recipe.weights.forEach((w, i) => {
        if (!state.sources[i]) state.sources.push(newSource(state.sources));
        state.sources[i].weight = w;
    });
    history.replaceState(null, '', location.pathname + location.search);
    const chain = [recipe.mode, ...recipe.steps.map((s) => s.mode)].map((id) => getAlgorithm(id).label).join(' → ');
    const many = recipe.weights.length > 1 ? ` with ${recipe.weights.length} weighted sources` : '';
    const what = recipe.name ? `“${recipe.name}” (${chain})` : chain;
    const message = `Recipe loaded: ${what}${many}, seed ${recipe.seed}. Add your text and press Mix it up.`;
    // Offer to keep a named recipe as a preset (once the page is set up).
    pendingRecipeName = recipe.name;
    setTimeout(() => {
        if (pendingRecipeName) {
            showStatus(message, { action: 'Save as preset', timeout: 20000, onAction: () => savePreset(pendingRecipeName) });
        } else {
            showStatus(message, { timeout: 12000 });
        }
    });
}

let pendingRecipeName = '';

function clearHistory() {
    const previous = state.history;
    state.history = [];
    renderHistory(state.history, restoreEntry);
    saveState();
    showStatus('History cleared.', {
        action: 'Undo',
        timeout: 10000,
        onAction: () => {
            state.history = previous;
            renderHistory(state.history, restoreEntry);
            saveState();
        },
    });
}

// ---------- Setup ----------

function initShortcutLabels() {
    const isMac = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.platform || '');
    els.mixShortcut.textContent = isMac ? '⌘ ↵' : 'Ctrl ↵';
    els.footerShortcut.textContent = `${isMac ? '⌘' : 'Ctrl'} + Enter to mix`;
    document.getElementById('editorShortcut').textContent = `${isMac ? '⌘' : 'Ctrl'} + Enter to finish · Esc to cancel`;
    els.mixBtn.setAttribute('aria-keyshortcuts', isMac ? 'Meta+Enter' : 'Control+Enter');
}

function init() {
    loadState();
    applyRecipeFromUrl();

    // Sources
    drawSources();
    els.addSource.addEventListener('click', addSource);
    initExamples(loadExample);

    // Method
    initLipogram();
    drawSteps();
    els.addStep.addEventListener('click', stepHandlers.onAdd);
    drawPresets();
    initPresetsMenu(savePreset);
    renderModes(state.mode, selectMode);
    showMode(state.mode);
    renderParams(state.mode, valuesFor(state.mode), onParamChange);

    // Seed
    showSeed(state.seed, state.seedLocked);
    initSeed({
        onType: (seed) => {
            state.seed = seed;
            state.seedLocked = true; // a typed seed is one you want to keep
            showSeed(state.seed, state.seedLocked);
            saveState();
        },
        onToggleLock: () => {
            state.seedLocked = !state.seedLocked;
            showSeed(state.seed, state.seedLocked);
            showStatus(state.seedLocked ? 'Seed locked: Mix will repeat the same result.' : 'Seed unlocked: every Mix will be different.');
            saveState();
        },
        onNew: () => {
            const wasLocked = state.seedLocked;
            state.seedLocked = false;
            doMix();
            state.seedLocked = wasLocked;
            showSeed(state.seed, state.seedLocked);
            saveState();
        },
    });

    // Mix and result actions
    els.mixBtn.addEventListener('click', doMix);
    els.remixBtn.addEventListener('click', doMix);
    els.copyBtn.addEventListener('click', () => currentEntry && copyText(keptText(currentEntry)));
    els.editBtn.addEventListener('click', startEdit);
    els.editDone.addEventListener('click', finishEdit);
    els.editCancel.addEventListener('click', cancelEdit);
    els.editorText.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            cancelEdit();
        } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            e.stopPropagation();
            finishEdit();
        }
    });
    els.eraseBtn.addEventListener('click', toggleErase);
    els.compareBtn.addEventListener('click', compareVariants);
    initCompare({ onKeep: keepVariant, onMore: compareVariants });
    els.useAsInputBtn.addEventListener('click', useResultAsInput);
    els.shareBtn.addEventListener('click', shareRecipe);
    els.sourcesToggle.addEventListener('click', toggleSourceMarks);
    els.posterBtn.addEventListener('click', () => currentEntry && openPoster(currentEntry));
    initPoster();
    dismissable(els.saveMenu);
    els.saveMenu.querySelectorAll('button[data-format]').forEach((btn) =>
        btn.addEventListener('click', () => {
            els.saveMenu.open = false;
            saveAs(btn.dataset.format);
        }),
    );
    els.historyClear.addEventListener('click', clearHistory);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !els.posterDialog.open && !els.compareDialog.open && resultMode !== 'edit') {
            e.preventDefault();
            doMix();
        }
    });
    initShortcutLabels();

    // History (and the last result, if any)
    renderHistory(state.history, restoreEntry);
    if (state.history.length) {
        currentEntry = state.history[0];
        show(currentEntry, { animate: false });
    }

    window.addEventListener('pagehide', saveNow);
}

init();
