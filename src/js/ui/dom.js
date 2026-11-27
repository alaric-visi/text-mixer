/** Element lookups, gathered in one place so IDs are not scattered across modules. */
const byId = (id) => document.getElementById(id);

export const els = {
    get sourceHeading() {
        return byId('sourceHeading');
    },
    get sourceList() {
        return byId('sourceList');
    },
    get addSource() {
        return byId('addSource');
    },
    get examples() {
        return byId('examples');
    },
    get examplesList() {
        return byId('examplesList');
    },
    get modeGroup() {
        return byId('modeGroup');
    },
    get methodDesc() {
        return byId('methodDesc');
    },
    get methodHint() {
        return byId('methodHint');
    },
    get params() {
        return byId('params');
    },
    get seedInput() {
        return byId('seedInput');
    },
    get seedLock() {
        return byId('seedLock');
    },
    get newSeed() {
        return byId('newSeed');
    },
    get mixBtn() {
        return byId('mixBtn');
    },
    get mixShortcut() {
        return byId('mixShortcut');
    },
    get footerShortcut() {
        return byId('footerShortcut');
    },
    get mastheadBar() {
        return byId('mastheadBar');
    },
    get output() {
        return byId('outputBox');
    },
    get resultMeta() {
        return byId('resultMeta');
    },
    get resultCount() {
        return byId('resultCount');
    },
    get resultFoot() {
        return byId('resultFoot');
    },
    get lockHint() {
        return byId('lockHint');
    },
    get saveMenu() {
        return byId('saveMenu');
    },
    get shareBtn() {
        return byId('shareBtn');
    },
    get announcer() {
        return byId('announcer');
    },
    get sourcesToggle() {
        return byId('sourcesToggle');
    },
    get sourceLegend() {
        return byId('sourceLegend');
    },
    get posterBtn() {
        return byId('posterBtn');
    },
    get editBtn() {
        return byId('editBtn');
    },
    get eraseBtn() {
        return byId('eraseBtn');
    },
    get resultEditor() {
        return byId('resultEditor');
    },
    get editorText() {
        return byId('editorText');
    },
    get editDone() {
        return byId('editDone');
    },
    get editCancel() {
        return byId('editCancel');
    },
    get stepList() {
        return byId('stepList');
    },
    get addStep() {
        return byId('addStep');
    },
    get thenNote() {
        return byId('thenNote');
    },
    get presetsMenu() {
        return byId('presetsMenu');
    },
    get presetList() {
        return byId('presetList');
    },
    get presetSave() {
        return byId('presetSave');
    },
    get presetName() {
        return byId('presetName');
    },
    get compareBtn() {
        return byId('compareBtn');
    },
    get compareDialog() {
        return byId('compareDialog');
    },
    get compareGrid() {
        return byId('compareGrid');
    },
    get compareMore() {
        return byId('compareMore');
    },
    get posterSources() {
        return byId('posterSources');
    },
    get posterSvg() {
        return byId('posterSvg');
    },
    get avoidInput() {
        return byId('avoidInput');
    },
    get avoidNote() {
        return byId('avoidNote');
    },
    get posterDialog() {
        return byId('posterDialog');
    },
    get posterCanvas() {
        return byId('posterCanvas');
    },
    get posterTitle() {
        return byId('posterTitleInput');
    },
    get posterNote() {
        return byId('posterNote');
    },
    get posterDownload() {
        return byId('posterDownload');
    },
    get outputActions() {
        return byId('outputActions');
    },
    get copyBtn() {
        return byId('copyBtn');
    },
    get remixBtn() {
        return byId('remixBtn');
    },
    get useAsInputBtn() {
        return byId('useAsInputBtn');
    },
    get status() {
        return byId('status');
    },
    get historySection() {
        return byId('historySection');
    },
    get historyList() {
        return byId('historyList');
    },
    get historyClear() {
        return byId('historyClear');
    },
};

/** Create an element with properties and children. */
export function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
        else el.setAttribute(k, v);
    }
    for (const child of children) el.append(child);
    return el;
}

export const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Close a <details> menu on Escape (returning focus to its summary) or on a click outside it. */
export function dismissable(details) {
    document.addEventListener('click', (e) => {
        if (details.open && !details.contains(e.target)) details.open = false;
    });
    details.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && details.open) {
            details.open = false;
            details.querySelector('summary').focus();
        }
    });
}
