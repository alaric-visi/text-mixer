// Time every method on a long text: node scripts/perf.mjs [kilobytes]
// The browser runs the same code, so these timings are a good guide to how long Mix takes.
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { ALGORITHMS, defaultValues, mix } from '../src/js/algorithms/index.js';
import { setNouns } from '../src/js/algorithms/n-plus-7.js';
import { EXAMPLES } from '../src/js/examples.js';
import { normalizeSources } from '../src/js/lib/sources.js';
import { mulberry32 } from '../src/js/lib/random.js';

setNouns(readFileSync(new URL('../assets/data/nouns.txt', import.meta.url), 'utf8').split('\n'));

const targetKb = Number(process.argv[2] ?? 500);
const base = EXAMPLES.map((e) => e.text.replace(/\n---\n/g, '\n')).join('\n\n');
let text = '';
while (text.length < targetKb * 1024) text += `${base}\n\n`;
const sources = normalizeSources([{ name: 'Long', text, weight: 50 }]);

console.log(`Text: ${(text.length / 1024).toFixed(0)} KB, ${text.split(/\s+/).length.toLocaleString()} words\n`);
for (const { id, label } of ALGORITHMS) {
    const t0 = performance.now();
    const r = mix(id, sources, defaultValues(id), mulberry32(1));
    const ms = performance.now() - t0;
    console.log(`${label.padEnd(14)} ${ms.toFixed(0).padStart(6)} ms   (${r.text.length.toLocaleString()} characters out)`);
}
