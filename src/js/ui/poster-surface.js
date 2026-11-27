/**
 * Two drawing surfaces with the same small interface, so one poster layout
 * can be drawn to a canvas (preview + PNG) or written as SVG (for design
 * software). All text is drawn on its alphabetic baseline.
 *
 *   rect(x, y, w, h, color)
 *   text(str, x, y, style)          style: { weight, size, family, spacing (em), color, align }
 *   polyline(points, color, width)  points: [[x, y], …]
 *   group({ x, y, angle }, draw)    draw inside a translated + rotated frame
 *   clip(x, y, w, h, draw)          draw clipped to a rectangle
 */

const measureCtx = document.createElement('canvas').getContext('2d');

function fontString({ weight = 400, size, family }) {
    return `${weight} ${size}px ${family}`;
}

/** Text width with the same font and letter-spacing the surfaces use. */
export function measureText(text, style) {
    measureCtx.font = fontString(style);
    if ('letterSpacing' in measureCtx) measureCtx.letterSpacing = `${style.spacing ?? 0}em`;
    return measureCtx.measureText(text).width;
}

/** Distance from the top of a line box to the baseline, for a font and size. */
export function ascent(style) {
    measureCtx.font = fontString(style);
    const m = measureCtx.measureText('Hg');
    return m.fontBoundingBoxAscent ?? style.size * 0.8;
}

export class CanvasSurface {
    constructor(canvas, width, height) {
        canvas.width = width;
        canvas.height = height;
        this.ctx = canvas.getContext('2d');
        this.ctx.textBaseline = 'alphabetic';
    }

    rect(x, y, w, h, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, w, h);
    }

    text(str, x, y, style) {
        const ctx = this.ctx;
        ctx.font = fontString(style);
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${style.spacing ?? 0}em`;
        ctx.fillStyle = style.color;
        ctx.textAlign = style.align ?? 'left';
        ctx.fillText(str, x, y);
        ctx.textAlign = 'left';
    }

    polyline(points, color, width) {
        const ctx = this.ctx;
        ctx.beginPath();
        points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    group({ x, y, angle = 0 }, draw) {
        this.ctx.save();
        this.ctx.translate(x, y);
        this.ctx.rotate((angle * Math.PI) / 180);
        draw();
        this.ctx.restore();
    }

    clip(x, y, w, h, draw) {
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.rect(x, y, w, h);
        this.ctx.clip();
        draw();
        this.ctx.restore();
    }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v) => Math.round(v * 100) / 100;

export class SvgSurface {
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.parts = [];
        this.clipCount = 0;
    }

    rect(x, y, w, h, color) {
        this.parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${color}"/>`);
    }

    text(str, x, y, style) {
        const anchor = style.align === 'right' ? ' text-anchor="end"' : '';
        const spacing = style.spacing ? ` letter-spacing="${n(style.spacing * style.size)}"` : '';
        this.parts.push(
            `<text x="${n(x)}" y="${n(y)}" font-family="${esc(style.family)}" font-weight="${style.weight ?? 400}" font-size="${n(style.size)}" fill="${style.color}"${spacing}${anchor} xml:space="preserve">${esc(str)}</text>`,
        );
    }

    polyline(points, color, width) {
        const pts = points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
        this.parts.push(`<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linejoin="round"/>`);
    }

    group({ x, y, angle = 0 }, draw) {
        this.parts.push(`<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})">`);
        draw();
        this.parts.push('</g>');
    }

    clip(x, y, w, h, draw) {
        const id = `clip${++this.clipCount}`;
        this.parts.push(`<clipPath id="${id}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath><g clip-path="url(#${id})">`);
        draw();
        this.parts.push('</g>');
    }

    /** The finished SVG document. `fontCss` embeds the fonts so it renders anywhere. */
    toString(fontCss = '', title = 'Text Mixer poster') {
        return [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}">`,
            `<title>${esc(title)}</title>`,
            fontCss ? `<defs><style>${fontCss}</style></defs>` : '',
            ...this.parts,
            '</svg>',
        ].join('\n');
    }
}

/** @font-face rules with the self-hosted fonts embedded as data URLs. */
export async function embeddedFontCss() {
    const fonts = [
        ['Jost', 500, 'jost-latin-500-normal.woff2'],
        ['Jost', 600, 'jost-latin-600-normal.woff2'],
        ['Jost', 700, 'jost-latin-700-normal.woff2'],
        ['Jost', 800, 'jost-latin-800-normal.woff2'],
        ['DM Mono', 400, 'dm-mono-latin-400-normal.woff2'],
    ];
    const rules = await Promise.all(
        fonts.map(async ([family, weight, file]) => {
            const res = await fetch(new URL(`../../../assets/fonts/${file}`, import.meta.url));
            const buf = new Uint8Array(await res.arrayBuffer());
            let bin = '';
            for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
            return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2');}`;
        }),
    );
    return rules.join('');
}
