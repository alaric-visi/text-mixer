# Text Mixer: Improvement Roadmap

The app is small, and it should stay small. The aim is a sharp, reliable, good-looking web tool that writers, poets, lyricists and artists come back to, not a large application. It lives online only, as a static site.

| Phase | Theme                             | Status                      |
| ----- | --------------------------------- | --------------------------- |
| 0     | Restructure into modules          | ✅ Done                     |
| 1     | Technical foundations & bug fixes | ✅ Done                     |
| 2     | User experience & accessibility   | ✅ Done (user testing left) |
| 3     | Visual redesign                   | ✅ Done                     |
| 4     | Features for creatives            | ✅ Done                     |
| 5     | Polish, release & community       | ✅ Done: 1.0.0              |

✅ done · 🟡 partly done · ⬜ not started

---

## Phase 0: Restructure ✅

- The single 800-line HTML file became `index.html`, separate stylesheets and ES modules (see README).
- The algorithms are **pure functions** `(text, options, rng) => string`, so they can be tested and reused.
- An **algorithm registry** (`algorithms/index.js`) is the single source of truth. The method picker, descriptions and sliders are generated from it.
- Node's built-in test runner, with a seeded RNG and no dependencies.

---

## Phase 1: Technical foundations & bug fixes

### 1.1 Bugs found during the split

| #   | Bug                                                               | Status                                                                            |
| --- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| a   | Word shuffle dropped or repeated words                            | ✅ Fixed; tested over several seeds                                               |
| b   | History restored only a 120-character preview                     | ✅ Stores full text, method, settings and seed                                    |
| c   | Cento was identical to Line shuffle                               | ✅ Real cento: alternates lines between sources (`---` or blank-line separated)   |
| d   | "Output length" meant characters in one mode and words in another | ✅ Each method has its own units and range                                        |
| e   | Markov order up to 12 just copied the source                      | ✅ Words memory is 1–4; Letters keeps 2–12                                        |
| f   | Dead-end jumps overshot the length and spliced mid-word           | ✅ Exact length; restarts at a word start (Letters) or a capitalised word (Words) |
| g   | Unloaded font weight used                                         | ✅ All weights self-hosted                                                        |
| h   | Mix button JS and CSS animations conflicted                       | ✅ CSS only                                                                       |
| i   | Unpinned icon font from a CDN                                     | ✅ Removed; icons are inline SVG                                                  |

### 1.2 Engineering

- ✅ **Shuffle:** partial Fisher–Yates. 0 = unchanged, 1 = uniform shuffle (tested for uniformity).
- ✅ **Seeded randomness** in the UI: seed shown, lockable, typeable and reproducible.
- ✅ **Persistence:** input, settings, seed and history saved to `localStorage`.
- ✅ **CI:** GitHub Actions runs the tests on Node 20 and 22.
- ✅ **Self-hosted fonts:** no third-party requests at all.
- ✅ **Lint and format:** ESLint and Prettier, `npm run check`, both in CI.
- ⬜ **Deploy:** turn on GitHub Pages after the first push (Settings → Pages → `main` / root).
- ✅ **Performance:** `npm run perf` times every method on 500 KB (about 99,000 words). All finish in under a second, after result building was made linear (Cut-up went from 24 s to 0.15 s). A Web Worker isn't needed. Saving trims history when browser storage is full.

---

## Phase 2: User experience & accessibility

### 2.1 Clarity

- ✅ A real `<h1>` (the masthead title).
- ✅ One-line description per method, updated on change.
- ✅ "Try an example" menu with public-domain texts. Each one switches to the method it suits best.
- ✅ Plain-language method names and sliders: Letters, Words, Memory, "Coherence ↔ Chaos".
- ✅ Line, word and character counts for the source and the result.
- ✅ A hint when the text is too short (or has too few sources) for the chosen method.

### 2.2 Flow

- ✅ ⌘/Ctrl+Enter to mix; arrow keys in the method picker.
- ✅ "Copied ✓" feedback, with a fallback when the Clipboard API is unavailable.
- ✅ **Undo** for "Use as input" and "Clear history".
- ✅ History: 12 items, each showing method and seed; clicking restores the result and its settings.
- ✅ Drag and drop `.txt` or `.md` onto the source.
- ✅ Settings always visible on desktop.
- ⬜ Pin or favourite history items so they're never pushed out (presets cover part of this).
- ⬜ Number keys 1–5 to switch method (left out for now: they clash with typing in the source).

### 2.3 Accessibility (WCAG 2.2 AA)

- ✅ Method picker is an ARIA radiogroup with arrow-key navigation.
- ✅ Every slider and field has a label; sliders announce their value in units ("2 words").
- ✅ The result and the status line are polite live regions.
- ✅ Visible focus styles everywhere; skip link.
- ✅ `prefers-reduced-motion` turns off the fade and the masthead animation.
- ✅ All text colours checked to meet 4.5:1 in both themes.
- ✅ 44 px minimum touch targets; full-width Mix on mobile.
- ✅ axe-core audit (WCAG 2.0–2.2 A/AA and best practice) across 17 states, light and dark, desktop and mobile: passes. The only remaining flag is an open dropdown covering buttons beneath it, which is expected. ⬜ Still worth doing: a hands-on screen-reader pass (VoiceOver, NVDA).
- ⬜ First-time user test with 3–5 people.

---

## Phase 3: Visual redesign ✅

Built from the approved mockups: Swiss/Constructivist style, taken from the reference image as a _style_, not copied.

- **Palette:** warm paper `#F4F1E8`, charcoal `#2E2E2C` and one red. The red is `#C73E2C` in light mode, darkened so white text on it passes, and `#F06A55` in dark mode, with dark text on it. Dark mode uses ink `#1A1918` paper and warm-white `#EDE8DC` type.
- **Type:** Jost (a free typeface similar to Futura) for headings and UI, bold, uppercase and letter-spaced. DM Mono for the text itself.
- **Structure:** square corners, heavy section rules and double rules.
- **Diagonals:** only the masthead is angled: −38° on desktop, −14° on phones. Everything you type into or click stays level. The red bar slides once on each mix.
- **Layout:** input on the left and output on the right on desktop; stacked on mobile, where the method picker scrolls sideways.
- All design values live in `src/styles/tokens.css`.

Follow-ups:

- ⬜ Social-share preview image (Open Graph) in the same style.
- ⬜ Check the masthead on very wide screens (2560 px and up) and on tablets in portrait.

---

## Phase 4: Features for creatives

### Done in the first round

- ✅ **Lock and re-roll:** lock lines of the result, and Mix replaces only the others. Prose is split into sentences so it can be locked too. Locks are saved with each history item.
- ✅ **Cut-up:** scraps of about _k_ words (cuts land ±1 word, like scissors), scattered and set two to a line.
- ✅ **Fold-in:** each line starts in source A and finishes in source B, with an adjustable fold point and raggedness. One source folds onto itself; long prose is split into sentences first.
- ✅ **Save** as `.txt` (just the result) or `.md` (the result plus its recipe).
- ✅ **Share recipe:** method, settings and seed in the URL hash, never the text. Opening the link applies the recipe and locks the seed.
- ✅ `---` separators are ignored as text by every method.

### Done in the second round

- ✅ **Poster export (PNG):** Square (1080 × 1080) and Portrait (1080 × 1350) for social posts, A4 (2480 × 3508, 300 dpi) for print; Paper or Ink colours; optional title. The result is set as large as fits, with a hanging indent; text that can't fit is cut, with a warning. Layout maths is tested separately from drawing.
- ✅ **Source cards with weights:** up to six named sources, each with a weight (0 = left out). Words and Letters build one weighted model, where each source's influence is set by its weight, not its length. Cento favours heavier sources. Examples with two sources load as two cards.
- ✅ **Source marks:** every method now records which source each piece of output came from. "Show sources" marks fragments with a colour and a distinct underline style per source (solid, dashed, dotted, double, wavy, thin), with a key and hover names. All colours pass 4.4:1 or better in both themes. Marks survive line locking and are saved in history.
- ✅ Sentence splitting no longer breaks after abbreviations such as "Mr." or "e.g.".

Finding: in Words, memory 2 rarely crosses between two different texts, because they seldom share two-word phrases (in testing, about one switch per 80 words). Memory 1 gives about five. The two-source example sets memory 1, and the method's description says so.

### Done in the third round

- ✅ **Edit in place:** "Edit text" opens the result in an editor. Unchanged lines keep their source marks, locks and blackout; changed lines are credited to a "Your edits" source. Esc cancels, ⌘/Ctrl+Enter finishes, and Undo is offered. Edited results are labelled "edited".
- ✅ **Lipogram:** "Leave out every word containing…" up to six letters, ignoring case and accents. It filters the sources before mixing, so all eight methods are guaranteed to avoid the letters (tested). A live note shows how many words it removes. It's saved with each result and carried in recipe links.
- ✅ **Blackout:** a new method that lays the sources out as a page and suggests about 15% of words to keep, in short phrases ("Phrases ↔ Single words" sets the run length). Any result can be blacked out with "Black out". In that mode every word is a toggle button, with Suggest, Show all and Cover all. Blackouts survive line locking and editing, Copy/Save/Use as input use only the kept words, and the poster draws solid bars.

### Done in the fourth round

- ✅ **Poster options:** "Mark which source each part came from" draws the same six underline styles as the screen, with a key above the footer. **SVG export** draws the same layout as an SVG with the fonts embedded (about 95 KB), via a shared drawing interface (`poster-surface.js`), so PNG and SVG always match.
- ✅ **Then (chains):** an optional second method runs on the result with the settings last chosen for it. Words are traced back to their original sources, so Show sources and poster marks still work (tested for every second step). A first-step blackout passes on only its kept words.
- ✅ **Presets:** five starters and the person's own (save, apply, delete with undo), saved in the browser.
- ✅ **Compare:** four variants with different seeds, respecting locked lines; "Four more"; keep one into history.
- ✅ **Recipe links** now carry the second step (with its settings) and source weights. Opening one creates enough source cards and sets their weights.
- ✅ **Word-level edit tracking:** a changed line is diffed word by word (longest common subsequence) against the most similar old line. Surviving words keep their source and blackout state, and a small edit keeps the line's lock.

### Done in the fifth round

- ✅ **N+7:** about 9,000 common nouns from WordNet 3.0. A word counts only if it is mainly used as a noun, and function words are excluded (`scripts/build-nouns.py`). The list is loaded only when the method is used (77 KB). Plurals, case and punctuation are kept, replacements are credited to a "Dictionary (N+7)" source, and replacements skip nouns containing lipogram letters.
- ✅ **Longer chains:** up to three further steps.
- ✅ **Presets in recipe links:** `name=` travels with the recipe, and opening it offers "Save as preset".

## Phase 5: Polish, release & community ✅

- ✅ **Unicode:** Letters works in graphemes (emoji and accented letters stay whole). Text mostly in Chinese, Japanese, Thai, Lao, Khmer or Burmese is split into words with `Intl.Segmenter` and joined without spaces, and 。！？ end sentences. Right-to-left text displays correctly (`dir="auto"`). Latin Extended and Cyrillic font subsets load only when needed. Known limits: posters lay out right-to-left text left-to-right, and blackout bars on posters are approximate for spaceless scripts.
- ✅ **About the methods** page (`about.html`), linked from every method description; `#method=` links open a method directly.
- ✅ **Web presence:** Open Graph and Twitter tags, a 1200 × 630 preview image built from the site's own masthead (`scripts/og-image.html`), and theme colours. The image URL must be made absolute after deploying (README).
- ✅ **Open source:** MIT `LICENSE`, `CONTRIBUTING.md` (adding a method, style, accessibility checklist, privacy rule), issue templates (bug, feature, new method), PR template.
- ✅ **Releases:** `CHANGELOG.md` (Keep a Changelog), version 1.0.0; tagging steps in the README.

## After 1.0

Ideas, in rough order of value:

1. **User testing** with three to five writers or artists, as planned in Phase 2.
2. **Screen-reader pass** with VoiceOver and NVDA.
3. **Pinned history items.**
4. **More N+7 dictionaries:** other languages, or "your own word list".
5. **Right-to-left posters.**
6. **Web Worker** for texts well beyond 500 KB, if anyone needs them.

## Out of scope (deliberately)

- Accounts, servers and databases. The app stays a static site, hosted online only.
- Offline support or installing it as an app (PWA). It lives on the web only.
- AI or LLM generation. The appeal is transparent, rule-based methods you can understand and control.
- A frontend framework. Vanilla JS plus the registry pattern is enough at this size. Reconsider only if Phase 4's interactive modes (erasure, lock and re-roll) become hard to manage.
