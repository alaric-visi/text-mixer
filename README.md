# Text Mixer

A small web tool for remixing text with rule-based methods from the cut-up and Oulipo traditions. Paste in a poem, a letter or a lyric (or several), pick a method and mix.

It runs entirely in the browser: no server, no account, no tracking, and your text never leaves your device.

## Methods

| Method                              | What it does                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Letters** (character n-gram)      | Learns which character follows each run of characters, then writes new text. Low memory invents words; high memory gives near-quotes. |
| **Words** (Markov chain)            | The same idea with words.                                                                                                             |
| **Cut-up**                          | Cuts the text into scraps of a few words, shuffles them and sets them two to a line (after Brion Gysin and William Burroughs).        |
| **Fold-in**                         | Folds one text over another: each line starts in one source and ends in the next.                                                     |
| **N+7**                             | Replaces every noun with the noun seven entries later in a dictionary (the Oulipo's classic).                                         |
| **Cento**                           | Stitches a poem from lines of several sources, alternating between them.                                                              |
| **Blackout**                        | Lays your text out as a page and blacks out all but a few words; click words to keep or cover them.                                   |
| **Word shuffle** / **Line shuffle** | Reorder words or whole lines.                                                                                                         |

The [About the methods](about.html) page tells the history of each.

## Features

- **Several sources** with names and **weights**. Words and Letters build one weighted model; weight 0 leaves a source out.
- **Further steps:** run up to three more methods on a result, e.g. Cut-up → Line shuffle.
- **Lipogram:** leave out every word containing chosen letters. It works with every method and is guaranteed to hold.
- **Show sources:** marks which source each part of the result came from, with a colour and a distinct underline style per source. This is traced through chains and edits.
- **Line locking:** lock the lines you like; Mix replaces only the rest.
- **Edit text:** change the result by hand. Unchanged words keep their sources, and new words are credited to "Your edits".
- **Black out any result,** with Suggest, Show all and Cover all.
- **Compare:** four variants side by side; keep the best.
- **Seeds:** the same text, settings and seed always give the same result. Lock or type a seed.
- **Presets:** six starters and your own.
- **Posters:** Square or Portrait for social posts, or A4 at 300 dpi, in Paper or Ink colours, with your title, source underlines and blackout bars. Download as PNG, or SVG (with fonts) for design software.
- **Save** as `.txt`, or `.md` with the recipe.
- **Share recipe:** a link carrying the method, settings, steps, seed, lipogram, weights and preset name, never the text.
- **History** of the last 12 results; **examples** from public-domain texts; **drag and drop** `.txt` files.
- **Any language:** emoji and accented letters are never split; Chinese, Japanese and Thai are handled word by word; right-to-left text displays correctly.
- **Accessible:** keyboard-operable throughout, screen-reader announcements, WCAG 2.2 AA contrast in light and dark, reduced-motion support.
- Light and dark themes follow your system setting. Your work is saved in the browser between visits.

## Running it locally

Browsers won't load JavaScript modules from `file://`, so serve the folder:

```bash
npm start                    # uses `npx serve`
# or
python3 -m http.server 8000  # then open http://localhost:8000
```

There's no build step. The site is the files in this folder.

## Development

```bash
npm install        # dev tools only (ESLint, Prettier, axe-core); the site has no dependencies
npm test           # 91 tests, Node's built-in runner, seeded so results are repeatable
npm run lint
npm run format     # Prettier
npm run check      # lint + format check + tests, as CI runs on every push
npm run perf       # time every method on a 500 KB text
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add a method (one file, one registry entry, tests and an About section), and [docs/ROADMAP.md](docs/ROADMAP.md) for the plan and its history.

## Project structure

```
text-mixer/
├── index.html, about.html        # The app and the About the methods page (markup only)
├── assets/
│   ├── fonts/                    # Jost + DM Mono (woff2, by script subset) and their OFL licences
│   ├── data/nouns.txt            # N+7 dictionary (WordNet 3.0) and its licence
│   ├── favicon.svg, og-image.png
├── src/
│   ├── styles/                   # tokens.css (colours, type), then one file per area
│   └── js/
│       ├── main.js               # Entry point: the app's actions
│       ├── state.js, storage.js  # State, saved to localStorage
│       ├── theme.js              # Light/dark (runs before first paint)
│       ├── examples.js           # Public-domain sample texts
│       ├── algorithms/           # One file per method + index.js (the registry)
│       ├── lib/                  # Pure logic, all tested: text, sources, builder (provenance),
│       │                         # segments (locking), chain, erasure, edit, constraints,
│       │                         # recipe, presets, export, poster-layout, random, shuffle
│       └── ui/                   # DOM modules: sources, controls, output, history, poster,
│                                 # poster-surface (canvas + SVG), compare, chain, seed, status
├── tests/                        # node --test
├── scripts/                      # Maintainer helpers (noun list, preview image, timing)
├── docs/ROADMAP.md
├── .github/                      # CI, issue and PR templates
├── CHANGELOG.md, CONTRIBUTING.md, LICENSE
```

## Publishing

```bash
git init
git add .
git commit -m "Text Mixer 1.0.0"
git branch -M main
git remote add origin git@github.com:<you>/text-mixer.git
git push -u origin main
git tag v1.0.0 && git push origin v1.0.0
```

Then:

1. **GitHub Pages:** _Settings → Pages → Deploy from branch → `main` / root_. There's no build, so that's all.
2. **Link previews:** social sites need absolute URLs. In `index.html` and `about.html`, change `og:image` to the full address (e.g. `https://<you>.github.io/text-mixer/assets/og-image.png`) and add `<meta property="og:url" content="…">`.
3. **Changelog link:** replace `OWNER` at the bottom of `CHANGELOG.md`.
4. **Release:** on GitHub, _Releases → Draft a new release_, choose tag `v1.0.0`, and paste the 1.0.0 section of the changelog.
5. **Labels:** add a `good first issue` label for contributors (the issue templates use `bug`, `enhancement` and `new method`).
6. **Custom domain (optional):** add it under _Settings → Pages_ and follow GitHub's DNS instructions.

## Licence

[MIT](LICENSE). Fonts: SIL Open Font License (`assets/fonts/`). N+7 dictionary: WordNet 3.0, © Princeton University (`assets/data/WORDNET-LICENSE.txt`). Example texts are in the public domain.
