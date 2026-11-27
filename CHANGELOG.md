# Changelog

All notable changes to Text Mixer. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-11-27

First public release.

### Added

- **N+7**: replaces every noun with the noun seven entries later in a dictionary of about 9,000 common nouns (from WordNet 3.0). N and the share of nouns changed are adjustable. The word list loads only when the method is used, and replacements respect the lipogram.
- **Further steps**: up to three methods run in turn on a result (was one).
- **Presets in recipe links**: a shared link can carry a preset's name, with a "Save as preset" button when it's opened.
- **About the methods** page with a short history of each method, linked from the method description.
- **Languages and scripts**: Letters works in whole characters (emoji and accented letters are never split); Chinese, Japanese, Thai and similar scripts are split into words and joined without spaces; 。！？ end sentences; right-to-left text displays correctly; Latin Extended and Cyrillic fonts load on demand.
- Hints when the text is too short for the chosen method.
- Link previews (Open Graph image and tags), theme colour.
- ESLint, Prettier and a `npm run check` script, all run in CI.
- `CONTRIBUTING.md`, issue and pull request templates, this changelog.

### Changed

- The method picker is a 3 × 3 grid.
- Long texts are much faster: building results is now linear (Cut-up on 500 KB went from 24 s to 0.15 s). `npm run perf` times every method.
- If saved history would exceed the browser's storage, older and larger items are dropped so sources and settings are always kept.

### Fixed

- Accessibility audit (axe-core, WCAG 2.2 AA) now passes: the mobile tagline meets contrast as large text.

## [0.6.0]

### Added

- Source marks on posters, and SVG poster export with embedded fonts.
- "Then": a second method run on the result, with provenance traced through it.
- Presets (built-in and your own).
- Compare: four variants side by side.
- Source weights and the second step in recipe links.
- Word-level edit tracking.

## [0.5.0]

### Added

- Edit the result in place, keeping sources, locks and blackout on unchanged lines.
- Lipogram: leave out words containing chosen letters.
- Blackout method, and blackout of any result; posters draw the bars.

## [0.4.0]

### Added

- Poster export (PNG): Square, Portrait and A4, Paper or Ink.
- Several source cards with weights.
- Show sources: colour and underline style per source, with a key.

### Fixed

- Sentences no longer split after abbreviations such as "Mr.".

## [0.3.0]

### Added

- Line locking; Cut-up and Fold-in methods; save as `.txt` or `.md`; recipe links.
- MIT licence.

## [0.2.0]

### Added

- New visual design (Swiss/Constructivist; light and dark), self-hosted fonts, inline icons.
- Seeds, examples, counts, file drop, keyboard shortcuts, undo, saved state, accessibility work.

### Fixed

- Word shuffle dropped or repeated words; history restored truncated text; Cento was identical to Line shuffle; output length units; Markov order range.

## [0.1.0]

- The original single-file app, split into modules with tests.

[1.0.0]: https://github.com/alaric-visi/text-mixer/releases/tag/v1.0.0
