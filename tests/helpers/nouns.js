// Load the N+7 noun list from disk (the browser fetches it instead).
import { readFileSync } from 'node:fs';
import { setNouns } from '../../src/js/algorithms/n-plus-7.js';

setNouns(readFileSync(new URL('../../assets/data/nouns.txt', import.meta.url), 'utf8').split('\n'));
