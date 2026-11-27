# Scripts

Helpers for maintainers. None of them are needed to run the site.

| File             | What it does                                                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build-nouns.py` | Rebuilds `assets/data/nouns.txt` (the N+7 dictionary) from WordNet 3.0. Get WordNet with `npm pack wordnet-db && tar -xzf wordnet-db-*.tgz`, then run `python3 scripts/build-nouns.py package/dict assets/data/nouns.txt`. |
| `og-image.html`  | Template for `assets/og-image.png`, the 1200 × 630 image shown when the site is shared. Serve the project (`npm start`), open `/scripts/og-image.html` in a browser window sized 1200 × 630, and take a screenshot.        |
| `perf.mjs`       | Times every method on a long text (`node scripts/perf.mjs`).                                                                                                                                                               |
