import { els } from './dom.js';
import { POSTER_FORMATS, fitText, fitRotatedTitle } from '../lib/poster-layout.js';
import { segmentsWithMarks } from '../lib/segments.js';
import { wordSpans } from '../lib/erasure.js';
import { describeEntry, usedSources } from '../state.js';
import { fileStem } from '../lib/export.js';
import { showStatus } from './status.js';
import { CanvasSurface, SvgSurface, measureText, ascent, embeddedFontCss } from './poster-surface.js';
import { downloadFile } from './output.js';

/** Poster palettes. Keep in step with src/styles/tokens.css. */
const PALETTES = {
    light: {
        paper: '#F4F1E8',
        ink: '#2E2E2C',
        muted: '#5F5B53',
        red: '#C73E2C',
        src: ['#C73E2C', '#2B5DA8', '#2E7D5B', '#8A5A00', '#7B3FA0', '#2E2E2C'],
    },
    dark: {
        paper: '#1A1918',
        ink: '#EDE8DC',
        muted: '#A8A296',
        red: '#F06A55',
        src: ['#F06A55', '#7FA8F0', '#6CC39A', '#E0A84A', '#C08CE8', '#EDE8DC'],
    },
};

const ANGLE = 38; // degrees, same as the masthead
const SANS = 'Jost, Futura, sans-serif';
const MONO = "'DM Mono', ui-monospace, monospace";

const options = { format: 'square', theme: 'light', title: '', sources: false };
let entry = null;

async function fontsReady() {
    if (!document.fonts) return;
    await Promise.all(['800 100px Jost', '700 100px Jost', '600 100px Jost', '500 100px Jost', "400 100px 'DM Mono'"].map((f) => document.fonts.load(f)));
}

/** Can this result's sources be marked on a poster? (Two or more, and no blackout.) */
const canMarkSources = (result) => usedSources(result).length > 1 && !result.kept;

/**
 * Underline a run of text in one of six styles, matching the on-screen marks:
 * solid, dashed, dotted, double, wavy and thin.
 */
function underline(surface, style, x1, x2, y, size, color) {
    const t = Math.max(2, size * 0.07);
    switch (style % 6) {
        case 0:
            surface.rect(x1, y, x2 - x1, t, color);
            break;
        case 1:
            for (let x = x1; x < x2; x += size * 0.75) surface.rect(x, y, Math.min(size * 0.5, x2 - x), t, color);
            break;
        case 2:
            for (let x = x1; x < x2; x += t * 2.2) surface.rect(x, y, Math.min(t, x2 - x), t, color);
            break;
        case 3:
            surface.rect(x1, y - t * 0.3, x2 - x1, t * 0.6, color);
            surface.rect(x1, y + t * 0.9, x2 - x1, t * 0.6, color);
            break;
        case 4: {
            const pts = [];
            const wave = size * 0.32;
            for (let x = x1; x <= x2; x += wave / 8) pts.push([x, y + t / 2 + Math.sin(((x - x1) / wave) * Math.PI * 2) * t * 0.9]);
            surface.polyline(pts, color, t * 0.8);
            break;
        }
        default:
            surface.rect(x1, y + t * 0.25, x2 - x1, Math.max(1.5, t * 0.45), color);
    }
}

/**
 * Lay out and draw a poster on any surface.
 * Layout: an angled title zone at the top (title, tagline, parallel rules, red bar),
 * a heavy rule, the result set as large as fits (with blackout bars or source
 * underlines if asked), an optional source key, then a double rule and the recipe.
 * Returns { truncated } so the dialog can warn when the text was cut.
 */
export function layoutPoster(surface, result, { format, theme, title, sources }) {
    const f = POSTER_FORMATS[format];
    const c = PALETTES[theme];
    const W = f.width;
    const H = f.height;
    const u = W / 1080;
    const margin = 72 * u;
    const zoneBottom = Math.round(H * f.zone);
    const marked = sources && canMarkSources(result);

    surface.rect(0, 0, W, H, c.paper);

    // ----- Angled title zone -----
    surface.clip(0, 0, W, zoneBottom, () => {
        const angled = (x, y, length, thickness, colour) =>
            surface.group({ x, y, angle: -ANGLE }, () => surface.rect(0, -thickness / 2, length, thickness, colour));
        angled(W * 0.56, zoneBottom + 4 * u, W * 0.7, 3 * u, c.ink);
        angled(W * 0.56 + 36 * u, zoneBottom + 4 * u, W * 0.7, 3 * u, c.ink);
        angled(W * 0.76, zoneBottom + 40 * u, W, 30 * u, c.red);

        const heading = (title.trim() || 'Text Mixer').toUpperCase();
        const titleStyle = { weight: 800, family: SANS, spacing: 0.03, color: c.ink };
        const ratio = measureText(heading, { ...titleStyle, size: 100 }) / 100;
        const size = fitRotatedTitle(ratio, W * 0.55, zoneBottom - margin * 1.4, ANGLE, 170 * u);
        const tagSize = Math.max(14 * u, size * 0.22);
        surface.group({ x: margin + size * 0.6, y: zoneBottom - 44 * u, angle: -ANGLE }, () => {
            surface.text(heading, 0, 0, { ...titleStyle, size });
            surface.text('CUT · SPLICE · REMIX', size * 0.05, tagSize * 1.6, { weight: 700, size: tagSize, family: SANS, spacing: 0.14, color: c.red });
        });
    });
    surface.rect(0, zoneBottom, W, 6 * u, c.ink);

    // ----- Footer: double rule and recipe -----
    const footerTop = H - margin - 64 * u;
    surface.rect(margin, footerTop, W - 2 * margin, 6 * u, c.ink);
    surface.rect(margin, footerTop + 12 * u, W - 2 * margin, 2 * u, c.ink);
    surface.text(describeEntry(result), margin, footerTop + 56 * u, { weight: 500, size: 22 * u, family: SANS, spacing: 0.02, color: c.muted });
    surface.text('TEXT MIXER', W - margin, footerTop + 56 * u, { weight: 700, size: 22 * u, family: SANS, spacing: 0.16, color: c.ink, align: 'right' });

    // ----- Source key (above the footer) -----
    let keyTop = footerTop;
    if (marked) {
        const keySize = 22 * u;
        keyTop = footerTop - 64 * u;
        let x = margin;
        for (const i of usedSources(result)) {
            const name = result.sourceNames?.[i] ?? `Source ${i + 1}`;
            const style = { weight: 600, size: keySize, family: SANS, spacing: 0.02, color: c.ink };
            const w = measureText(name, style);
            surface.text(name, x, keyTop + keySize, style);
            underline(surface, i, x, x + w, keyTop + keySize * 1.35, keySize, c.src[i % 6]);
            x += w + 40 * u;
        }
    }

    // ----- The result, as large as fits -----
    const boxTop = zoneBottom + 72 * u;
    const box = { width: W - 2 * margin, height: keyTop - 56 * u - boxTop };
    const mono = (size) => ({ weight: 400, size, family: MONO, color: c.ink });
    const measure = (text, size) => measureText(text, mono(size));
    const { segments } = segmentsWithMarks(result);
    const lineHeight = marked ? 1.6 : 1.45;
    const fit = fitText(
        segments.map((s) => s.text),
        { ...box, measure, minSize: Math.round(14 * u), maxSize: Math.round(64 * u), lineHeight, indent: 1.5 },
    );
    const size = fit.size;
    const base = ascent(mono(size));
    const space = measure(' ', size);

    // Each word's source, per line (for underlines).
    const wordSource = segments.map((seg) => wordSpans(seg.text).map((w) => seg.marks.find((m) => m.start <= w.start && w.start < m.end)?.source ?? null));

    fit.rows.forEach((row, i) => {
        const x0 = margin + (row.indent ? 1.5 * size : 0);
        const top = boxTop + i * size * lineHeight;
        const y = top + base;
        const pieces = row.text.split(' ');
        const wordOf = (k) => row.words[k] ?? row.words[row.words.length - 1];

        if (result.kept) {
            // Blackout: kept words in ink on paper; runs of covered words as one solid bar.
            const keep = new Set(result.kept[row.line] ?? []);
            const bar = (from, to) => {
                const left = Math.floor(from);
                surface.rect(left, Math.floor(top - size * 0.12), Math.ceil(to) - left, Math.ceil(size * 1.24), c.ink);
            };
            let x = x0;
            let runStart = null;
            let runEnd = 0;
            pieces.forEach((piece, k) => {
                const w = measure(piece, size);
                if (keep.has(wordOf(k))) {
                    if (runStart !== null) bar(runStart, runEnd);
                    runStart = null;
                    surface.text(piece, x, y, mono(size));
                } else {
                    if (runStart === null) runStart = x;
                    runEnd = x + w;
                }
                x += w + space;
            });
            if (runStart !== null) bar(runStart, runEnd);
            return;
        }

        surface.text(row.text, x0, y, mono(size));
        if (!marked) return;
        // Underline runs of words from the same source.
        let x = x0;
        let run = null; // { source, start, end }
        const flush = () => {
            if (run && run.source !== null) underline(surface, run.source, run.start, run.end, y + size * 0.2, size, c.src[run.source % 6]);
        };
        pieces.forEach((piece, k) => {
            const w = measure(piece, size);
            const source = wordSource[row.line]?.[wordOf(k)] ?? null;
            if (run && run.source === source) run.end = x + w;
            else {
                flush();
                run = { source, start: x, end: x + w };
            }
            x += w + space;
        });
        flush();
    });

    return { truncated: fit.truncated };
}

async function render() {
    if (!entry) return;
    await fontsReady();
    const f = POSTER_FORMATS[options.format];
    const { truncated } = layoutPoster(new CanvasSurface(els.posterCanvas, f.width, f.height), entry, options);
    els.posterNote.textContent = truncated ? 'The result is too long for this poster, so it has been cut. Try Portrait or A4, or lock a shorter result.' : '';
}

function downloadPng() {
    els.posterCanvas.toBlob((blob) => {
        if (!blob) {
            showStatus('Could not make the image. Please try again.');
            return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileStem(entry)}-poster-${options.format}.png`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showStatus(`Saved ${a.download}.`);
    }, 'image/png');
}

async function downloadSvg() {
    const label = els.posterSvg.textContent;
    els.posterSvg.textContent = 'Preparing SVG…';
    try {
        await fontsReady();
        const f = POSTER_FORMATS[options.format];
        const svg = new SvgSurface(f.width, f.height);
        layoutPoster(svg, entry, options);
        const name = `${fileStem(entry)}-poster-${options.format}.svg`;
        downloadFile(name, svg.toString(await embeddedFontCss(), options.title || 'Text Mixer poster'), 'image/svg+xml');
        showStatus(`Saved ${name}.`);
    } catch {
        showStatus('Could not make the SVG. Please try again.');
    } finally {
        els.posterSvg.textContent = label;
    }
}

/** Wire the poster dialog once. */
export function initPoster() {
    const form = els.posterDialog.querySelector('form');
    form.addEventListener('change', () => {
        options.format = form.elements.posterFormat.value;
        options.theme = form.elements.posterTheme.value;
        options.sources = els.posterSources.checked;
        render();
    });
    els.posterTitle.addEventListener('input', () => {
        options.title = els.posterTitle.value;
        render();
    });
    els.posterDownload.addEventListener('click', downloadPng);
    els.posterSvg.addEventListener('click', downloadSvg);
    // Close when the backdrop is clicked.
    els.posterDialog.addEventListener('click', (e) => {
        if (e.target === els.posterDialog) els.posterDialog.close();
    });
}

/** Open the poster dialog for a result. */
export function openPoster(result) {
    entry = result;
    const form = els.posterDialog.querySelector('form');
    if (!els.posterDialog.dataset.opened) {
        // First open: match the page's theme.
        options.theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
        form.elements.posterTheme.value = options.theme;
        els.posterDialog.dataset.opened = '1';
    }
    const can = canMarkSources(result);
    els.posterSources.disabled = !can;
    document.getElementById('posterSourcesNote').textContent = can ? '' : result.kept ? '(not with a blackout)' : '(needs two or more sources)';
    if (!can) els.posterSources.checked = false;
    options.sources = els.posterSources.checked;
    els.posterDialog.showModal();
    render();
}
