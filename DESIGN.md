# DESIGN.md: openbeads visual language

The entry point to how openbeads looks and behaves. The design lives in the **openbeads design system**, owned by this repo in [`docs/design/system/`](docs/design/system/README.md) (ADR 0030). This file says which source wins, where each topic lives, how the app wires the design in, and how to change it. Every UI change follows it (ADR 0021).

**Before building or changing UI:** read the design system's [README](docs/design/system/README.md) for the rules that hold everywhere, then the card of each component you touch, then the guideline for the topic (§3). Use tokens; never type a color, size, duration or z-index by hand.

---

## 1. Principles

An editor, not a page. One accent per theme. Flat, with hairlines. Strict type roles. Nothing borrowed. The [README](docs/design/system/README.md#principles) states them in full.

---

## 2. Which source wins

| For | The source is |
|---|---|
| Tokens as data | `docs/design/system/tokens.json` |
| The tokens as CSS | `src/styles/tokens.css` |
| Values that aren't tokens (motion, fills, scrims, component sizes), in every theme | `src/styles/design-values.css` (the shared controls' own sizes: §4.6) |
| How a component looks and behaves | its card, `docs/design/system/components/<Name>/README.md` |
| A rule about more than one component | the guideline for its topic (§3) |
| The words the app shows | `src/i18n` |
| Why a wording was chosen, and the rules of writing | `docs/design/system/copy/` and `docs/design/system/writing.md` |
| Artwork: logo, favicon, icons, cursors | the files in `docs/design/system/assets/` and `docs/design/system/favicon/` |
| How the app wires the design in | this file, §4 |

- **The design system wins** over this file for everything but §4. Don't copy a value from it here or into a ticket: link to it.
- **The app wins over a card** where it differs on purpose: fix the card (§6). A value written by hand that equals a token is a bug in the code.
- **A need nothing covers** is added to the design system in the same commit as the code (§6), never invented in a component only.

---

## 3. Where each topic lives

Paths are under [`docs/design/system/`](docs/design/system/README.md).

| Topic | File |
|---|---|
| Principles, color, type, spacing, corners and elevation, logo, favicon, and the index of the cards | [`README.md`](docs/design/system/README.md) |
| What each token is for | [`tokens.json`](docs/design/system/tokens.json), its `usage` lines |
| Screen sizes, touch, screen edges, longer text | [`responsive.md`](docs/design/system/responsive.md) |
| Which form control; empty, loading, errors and results | [`forms-and-states.md`](docs/design/system/forms-and-states.md) |
| Hover, pressed, disabled, selected; motion; Row progress and Show the thread | [`interaction-and-motion.md`](docs/design/system/interaction-and-motion.md) |
| Contrast, high contrast, never color alone, text size, keyboard and the focus ring, screen readers, stacking order | [`accessibility.md`](docs/design/system/accessibility.md) |
| PDF and PNG exports | [`printed-output.md`](docs/design/system/printed-output.md) |
| Voice, sentence patterns, glossary, numbers and units | [`writing.md`](docs/design/system/writing.md) |
| Wording decisions, by area of `src/i18n/en/` | [`copy/`](docs/design/system/copy) |
| How icons are drawn, and their sizes | [`assets/Icons/`](docs/design/system/assets/Icons/README.md) |
| Logo and app icons | [`assets/Logos/`](docs/design/system/assets/Logos/README.md) |
| The canvas pointer of each tool | [`assets/Cursors/`](docs/design/system/assets/Cursors/README.md) |

The app has one layout at every width (ADR 0046): the canvas box fills the screen, with the Canvas strip on top and the Tool pill floating over the drawing area.

---

## 4. App-specific notes

What the design system doesn't carry, because it's about how this codebase uses it.

### 4.1 Themes in the app

- Three themes: `light`, `dark` and `contrast` (high contrast), written as `data-theme` on `<html>` with the
  matching `color-scheme`, before first paint, by a small inline script in `index.html`, so there is no flash of the
  wrong theme.
- With no pick, the theme follows the device, live: `prefers-color-scheme`, and `prefers-contrast: more` for high
  contrast. A pick in the Menu's Preferences (Match device, Light, Dark, High contrast) wins over it and is remembered
  on this device, like the language.
- `lang` on `<html>` follows the app language.

### 4.2 The canvas renderer's `ProjectTheme`

The Project renderer (ADR 0018) draws in a canvas, an export and a test, none of which can read CSS. So it takes its colors from a `ProjectTheme` object (`src/rendering/beadLook.ts`), one per theme, whose values are copied from the tokens. `src/rendering/projectThemes.test.ts` keeps them equal to `tokens.json`, so a token can't change without the canvas.

| `ProjectTheme` field | Token |
|---|---|
| `background` | `board` on screen, `print-board` in exports |
| `canvas` | `box` |
| `offShape` | `frame-off-shape` |
| `rim`, `outline`, `seam` | `bead-rim`, `bead-outline`, `bead-seam` |
| `emptyBead`, `positionMark` | `bead-empty`, `position-mark` |
| `pieceLine`, `frameLine` | `line-strong`, `ink` |
| `ruler`, `rulerStrong` | `ruler`, `body` |
| `marker`, `markerCase` | `marker`, `canvas` |
| `mirror`, `accent`, `danger` | the tokens of the same name |
| `thread`, `margin.line` | `drawing-thread`, `margin-line` |

- What each is drawn as: the [BeadBoard](docs/design/system/components/BeadBoard/README.md) card.
- `markerCase` is the page's `canvas` token, never the color of the maker's own Background.
- On screen the drawing area's color is the layer's own Background (`src/rendering/canvasBackgrounds.ts`), not always `box`. Its choices are the `canvas-bg-*` tokens, copied into that file and held equal by `canvasBackgrounds.test.ts`. Each background but the two defaults carries its own ruler and empty bead colors there ([CanvasBackground](docs/design/system/components/CanvasBackground/README.md) card).
- A Frame is drawn in a second `ProjectTheme` on its own Background (`frameTheme`), which an export never passes.

### 4.3 Exports are always light

PNG and PDF exports use the light `ProjectTheme` with `print-board`, whichever theme the user works in, so a printed
chart looks the same everywhere. Their layout is `printed-output.md` and the `print-*` tokens.

Exports are drawn on a canvas, which does not wait for web fonts: the export code awaits `document.fonts.load()` for
every face it uses (Inter 400/500/600/700, DM Mono 400, Instrument Serif italic, and the two Cyrillic fallbacks)
before the first page is drawn, or the text falls back to a system font.

### 4.4 Fonts are bundled

Inter (400/500/600/700), DM Mono (400) and Instrument Serif (italic 400), plus JetBrains Mono and Source Serif 4 for the
Cyrillic glyphs DM Mono and Instrument Serif lack, ship with the app as same-origin `woff2` files under
`public/fonts/`. They are never loaded from a font CDN: the app works offline and makes no third-party requests
(ADR 0001). Chinese uses the device's own font. All five are SIL Open Font License.

### 4.5 Icons and logo in the UI

The SVG files carry a fixed `#1f1f1f` stroke because an `<img>` can't inherit color. The app inlines them and sets
`stroke: currentColor` (the logo mark: `stroke: var(--accent)`). Take the files from the design system; don't redraw
them. Every icon in the UI goes through `AppIcon`; no inline `<svg>`.

When installed (ADR 0045) the app's icon is `bd-beads-app-icon.svg` (and its PNGs, drawn from it by
`npm run store:images`; `docs/deploy.md`) and its window frame and launch
background are the light theme's `surface`; `public/manifest.webmanifest` and the `theme-color` tags in the two HTML
pages hold those literal values (a manifest and a page's `<head>` can't use CSS tokens), and `src/styles/splash.test.ts`
checks them against `tokens.json`. The splash in `index.html` is held to the same tokens by that test.

### 4.6 Tokens in the app's CSS

- The app imports `src/styles/tokens.css` (the three theme blocks and the other families) once, at the root of its
  styles. Components name the token (`var(--ink)`), never its value.
- The values that aren't tokens (motion, `--hover-fill`, `--press-fill`, `--track-fill`, scrims, component sizes, and
  their dark and contrast overrides) are written in `src/styles/design-values.css`.
- Media queries can't read custom properties, so the breakpoints are written as literal values that match the `bp-*`
  tokens (`@media (min-width: 744px)`).
- The shared controls' own sizes (`--control-height`, `--menu-width`, `--popover-width`) stand in
  `src/styles/controls.css`, beside the rules that use them. That is one family's place, not a fourth source: a new
  value that isn't a token goes in `design-values.css`.
- Every UI corner is a step of the radius scale (`radius-*`), `0` or `inherit`, or a `calc()` made from a step
  (`src/styles/radiusScale.test.ts` fails on anything else). A nested corner is such a `calc()`: the outer step less the
  gap ([README](docs/design/system/README.md#spacing-corners-elevation)). `--canvas-box-radius` names the step the canvas
  box and its bars share. Three values that trace corners the Canvas draws (`--margin-sheet-radius`,
  `--margin-border-radius`, `--piece-line-radius`) are drawing geometry, outside the scale.

### 4.7 The Homepage's scroll story

The Homepage card describes the page; how the app builds it is in [`docs/homepage.md`](docs/homepage.md).

### 4.8 Decisions

- ADR 0021: the visual language follows this file and the
  design system, and the desktop layout.
- ADR 0001: no third-party requests (bundled fonts).
- ADR 0012: the save state shown is the whole library's.
- ADR 0026: measured sizes are estimates.
- ADR 0018: one renderer draws the Project.

---

## 5. The card template

One folder per component, `docs/design/system/components/<Name>/README.md`, written in this order. Leave out empty sections.

```markdown
# Name: one line on what it is, and the path of the component that draws it
## Look (token names)
## States
## Behavior
## Sizes and input
## Accessibility
```

- **Aim for 400 words**, 1,500 for a whole screen. A true rule is never cut to fit: a card that needs more has its own limit, with the reason, in `src/styles/designCards.test.ts`.
- **Say what the app does now.** Intent, states, behavior, accessibility, limits, and the reason where a rule looks wrong without it. No history, ticket numbers or sign-off notes: git has them. Link an ADR only where it explains a rule.
- **Name the token, never its value.** A size that lives in CSS is named too, not restated.
- **State a rule once,** in its highest home: a guideline, then a card. Link to it from the others.
- **Leave out the app's strings** (`src/i18n` has them) and what is plain from the component's code.

---

## 6. Changing the design system

The repo owns the design system (ADR 0030), and it is the only source. When a change touches how something looks, reads or behaves, edit the design system in the same commit as the code:

1. **The component's card.** A new component gets a new folder and one line in the index of [`README.md`](docs/design/system/README.md#index). One the app no longer has loses both, once any rule still true has moved.
2. **Tokens:** `docs/design/system/tokens.json` and `src/styles/tokens.css` together (`src/styles/tokens.test.ts` compares them). A new token needs a role name and a `usage` line, in all three themes where it differs.
3. **Values that can't be tokens:** `src/styles/design-values.css` (§4.6). One nothing uses any more goes: `src/styles/designValues.test.ts` fails on it.
4. **A guideline** (§3), when a rule about more than one component changes.
5. **Wording:** the strings in `src/i18n`; the area's file in `copy/` only for a decision the strings can't show.
6. **Canvas tokens:** the `ProjectTheme` check (§4.2) fails if one changed without the renderer.

If the app deliberately differs from a card, fix the card to say what the app does (and why, in one line), not the other way round.

One exception, by the owner's choice: a look approved as a whole may be written into the cards before it is built, so its tickets build from one text. Each such part says "approved, not yet in the app" and names the open ticket that builds it, and that ticket removes the note when it lands. When a redesign is fully built, its card has one spec: what the old sections decided that is still true is folded in, and the rest goes.

`src/styles/designCards.test.ts` fails when a card names a custom property that doesn't exist, links to nothing, is missing from the index, tells its history or runs over its word limit.
