# Contributing to Text Mixer

Thanks for wanting to help. Text Mixer is deliberately small: plain HTML, CSS and JavaScript modules, no framework and no build step. Please keep it that way.

## Getting started

```bash
npm install      # dev tools only: ESLint, Prettier, axe-core
npm start        # serve the site at http://localhost:3000
npm run check    # lint + formatting + tests, the same as CI
```

Node 20 or newer is needed for the tools and tests. The site itself needs only a modern browser.

## Adding a method

Most contributions are new methods, and they're designed to be easy:

1. Create `src/js/algorithms/your-method.js` exporting a function `(sources, options, rng) => { text, marks }`.
   - `sources` is `[{ name, text, weight }]`, already split and cleaned (see `lib/sources.js`).
   - Use only `rng()` for randomness, never `Math.random()`, so seeds reproduce results.
   - Build the output with `ResultBuilder` (`lib/builder.js`), adding each piece with the index of the source it came from, so Show sources works. Separators (spaces, line breaks) are added with no source.
   - For words, use `getWords` / `wordJoiner` from `lib/text.js` so languages without spaces between words work.
   - Optionally return `kept` (a blackout) or `extraSources` (sources the method adds itself, as N+7 does).
2. Register it in `src/js/algorithms/index.js` with an `id`, a short `label`, a `name`, a one-sentence `description` and its `params` (sliders).
3. Add tests in `tests/`: output from the right sources, same seed → same result, and anything specific to the method.
4. Add a short history and "In Text Mixer" note to `about.html`.

The method picker, sliders, chains, presets, recipe links, Compare and the poster all pick it up automatically.

## Style

- Run `npm run format` before committing. ESLint and Prettier settings are in the repo.
- Comments explain _why_, in plain English.
- Colours, type and spacing live in `src/styles/tokens.css`. Don't hard-code colours elsewhere.
- Every text colour must meet WCAG AA contrast (4.5:1, or 3:1 for large text) in both themes.

## Accessibility checklist for UI changes

- Real `<button>`, `<a>`, `<input>` and `<label>` elements. No click handlers on `div`s.
- Everything works with the keyboard, with a visible focus style.
- Touch targets are at least 44 × 44 px.
- New motion respects `prefers-reduced-motion`.
- Check in light and dark mode, and at 390 px wide.

## Privacy

Text Mixer never sends anyone's text anywhere. Please don't add analytics, third-party scripts, fonts from CDNs or anything else that makes network requests with user data.

## Pull requests

Keep them focused: one method or one fix per PR. Describe what changed and how you tested it. CI must pass.
