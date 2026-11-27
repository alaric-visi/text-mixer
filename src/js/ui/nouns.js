import { setNouns, nounsLoaded } from '../algorithms/n-plus-7.js';

let loading = null;

/** Fetch the N+7 noun list once (about 77 KB), the first time it's needed. */
export function loadNouns() {
    if (nounsLoaded()) return Promise.resolve();
    if (!loading) {
        loading = fetch(new URL('../../../assets/data/nouns.txt', import.meta.url))
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.text();
            })
            .then((text) => setNouns(text.split('\n')))
            .catch((err) => {
                loading = null;
                throw err;
            });
    }
    return loading;
}
