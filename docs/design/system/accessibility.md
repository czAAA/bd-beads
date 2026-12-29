# Accessibility and stacking

Every screen meets WCAG 2.2 AA in all three themes and works with a keyboard, a screen reader, 200% zoom and system high contrast. The one exception is placing beads, which needs a pointer or touch ([below](#beads-and-the-keyboard)). Layers stack in one fixed order.

## Contrast

- **Text 4.5:1, meaningful marks 3:1** (the focus ring, control borders, the selected ring), in light, dark and high contrast. `src/styles/tokenContrast.test.ts`, `contrast.test.ts` and `tooltip-contrast.test.ts` hold the pairs that are easy to break: a new pair goes there.
- **Accent buttons carry dark labels** (`on-accent`), in both themes, and hover lightens to `accent-hover`. White on the brand orange would not pass.
- **Accent as text or a thin mark** is `accent-strong`. `accent` is for fills, the current row and the logo.
- **Red is only for what fails or deletes.** `danger` is a red of its own in light, not the accent's orange, so a destructive row and an accent never look alike.
- **Where a border is a control's only edge** it has the contrast of a mark: `field-line` on fields and Steppers, `button-line` in dark, `switch-off` on an off Switch.
- **Rulers** read on every Canvas background, and more strongly where it counts: every 5th number in `body`, the current pass in a `marker` pill.
- **The logo on an accent tile** (the app icons, the Cover page) stays white in light: a graphic needs only 3:1.

## High contrast

- **The third theme,** `contrast`, follows `prefers-contrast: more` until the person picks a theme ([MenuPanel](components/MenuPanel/README.md)).
- It is light-based: text at 7:1 or more, every surface white, every line dark and 2px (`--border-emphasis`), no shadow, a thicker focus ring (`--focus-width`). Bead colors never change.
- Pressed and hover fills stay light enough for black text. A pressed link keeps its strength and thickens its underline instead of fading.
- **`forced-colors: active`** (Windows): system colors win, outlines and borders stay, and what is focused, active or on uses `Highlight`. A control that would vanish keeps its shape in system colors, as the [Switch](components/SwitchAndFileButton/README.md) does.

## Never color alone

- Every state with a color also has a shape or a word: the active tool its inset outline, a selected swatch its ring, an error its icon and sentence, the current row its outline and "Row 12", the Frame a line plus its rulers.
- Bead colors carry names in Beads needed and in swatch labels ("Color 1, red").

## Text and zoom

- Type is in `rem` and the root size in percent, so the browser's text size scales the chrome (`src/styles/textSize.test.ts` fails on px type). At 200%, on a phone and an iPad too, nothing scrolls sideways, and panels and dialogs fit, a row wrapping under its label where it has no room beside it.
- The canvas, the rulers and printed pages are drawn in px and keep their size.
- Page zoom is locked, so the pill and the panels never leave the screen (ADR 0034).
- `meta-tiny` and `ruler` are the smallest text; a phone's rulers are a step larger.
- `lang` on `<html>` follows the app language, and a text in another language carries its own.

## Keyboard

- **Tab order** (ADR 0075): the Canvas strip (Menu and Project, the Wordmark, the right-hand tools), the Tool pill, each Frame's sheet ([MarginSheet](components/MarginSheet/README.md)), and the Selection and Mirror bars while they show. There is no skip link: the Pattern takes no focus (ADR 0099).
- **One stop per group,** arrow keys inside it, stopping at the ends. A bar steps with ←/→; the Tool pill follows the side it is docked to, with Home and End.
- **Enter or ↓** on a button that opens a menu or panel opens it with focus on its first item. In an open panel Tab and Shift+Tab wrap, so focus never goes to the controls under it.
- **Escape closes the top-most thing,** and focus returns to what opened it. Modals trap focus.
- **From the keyboard** the Colors popover opens on the chosen swatch, and choosing or Escape gives focus back to the Colors tile, whose Tooltip stays hidden meanwhile.
- **A disabled control that has a reason** stays focusable (`aria-disabled`), so the reason can be read.

### The focus ring

`--focus-width` of `focus-ring`, just inside the control's edge (`--focus-offset`). It is neutral, never the accent, so it never reads as "selected" (ADR 0075). Where it would vanish into the control's fill:

- **on `ink`** (a chosen segment, a lit toggle) it is `--focus-ring-lit`, inside the control's own edge (`--focus-offset-lit`);
- **on an accent or danger fill** it takes the fill's label color, `--focus-ring-on-accent` or `--focus-ring-on-danger`; a disabled primary keeps the usual ring;
- **on a swatch,** whose fill can be any color, it is two-tone: `focus-ring` with a band of `--focus-ring-band` inside it, so one of the two always shows.

## Beads and the keyboard

The keyboard doesn't place, erase or select beads (ADR 0099): the Pattern is for a pointer or touch, takes no focus and has no cursor ring. The tool keys, Select all, removing a Selection, Undo and Redo, Space to pan, the resize and move handles' keys and Show the thread still work.

## Screen readers

- **Landmarks:** one `banner` and one `main` per page, and nothing outside a landmark but live regions and dialogs. In the editor the Canvas strip is the banner and the rest of the canvas box is the `main`. A panel's own header and footer are plain boxes: in a dialog, `header` would be a second banner. The Homepage's demo editor is a named region with no `main` of its own.
- **Panels** are `dialog`s named by their title, except the Menu, a plain `region` of buttons whose Subpanels are dialogs.
- **Headings:** one `h1` per page, sections `h2`, what sits under one `h3`. The look of a heading never follows its level.
- **The Pattern** is `role="img"`, named with its size, colors and progress. Beads needed is its text equivalent.
- **A control with words on it is called by those words, first** (WCAG 2.5.3). Anything more goes after them, as visually hidden text or a description. A shortcut is `aria-keyshortcuts`, not part of the name. A picker or Stepper is named with its label, then its value.
- **An icon-only button** has a name in the app's own words, and one that acts on a thing names it ("Rename Moth").
- **Toggles** use `aria-pressed`, a Switch `role="switch"`, a list with one choice `radiogroup` or `menu`, folding sections `aria-expanded`.
- **What a sighted person gets from decoration,** a screen reader doesn't need: a decorative picture or a canvas hint is `aria-hidden`, and is never the only place that says something.
- **Announcements:** results are `role="status"`, errors `role="alert"`, one per action, none for painting single beads. A move of the row says the counter's words, then the end the row starts at and, with Color counts on, its beads.

## Stacking order

| Token | Layer |
| --- | --- |
| `z-canvas-overlay` | What floats inside the canvas box: the Tool pill, the canvas hints |
| `z-chrome` | The Save reminder, an article's step bar |
| `z-context-bar` | The Selection and Mirror bars |
| `z-popover` | Menus, panels, popovers, the Radial toolbox, the phone's Frame tools sheet |
| `z-toast` | Toasts: over panels, so a result is never hidden |
| `z-modal` | Modals |
| `z-tooltip` | Tooltips: always on top |

- A modal's scrim sits one below it. One modal at a time, and focus returns to what it was opened from.
- **A page's modal, a Tooltip and a popup anchored to its button** open in the browser's top layer, which no z-index reaches, the last one opened on top. A popover whose own button asks a question closes first. A modal in the Homepage's demo stays inside its box.
- **Popovers anchored to the Tool pill and the Radial toolbox** are drawn in the app shell, not the canvas box, so nothing clips them.
- **An App page is not a layer** (ADR 0085): it takes the Canvas's place, below everything in this table, and its Escape comes last.
