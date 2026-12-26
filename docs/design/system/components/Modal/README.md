# Modal

A centered dialog for confirmations (Delete all?, Replace bead?). Keyboard shortcuts is no Modal: it is a Menu Subpanel (ShortcutsHelp card, ticket 1159). (Derived in DESIGN.md.)

- Width 420 (confirm) to 560 (panels), `canvas` fill in light / `panel` in dark (plus a 1px `line-strong` border), radius-lg, `elevation-3`, padding 24.
- **Picture (ticket 1523):** as wide and tall as the picture it shows, up to the screen less the scrim's margin; padding 12. The header stays, with the title and a **Close** icon button (`close`, 20px) on the right; a picture larger than the room scrolls under it. Only for looking, so it has no actions (Academy card, Enlarge).
- **Several answers (ticket 1283):** a question with more than one answer holds them in one split button beside Cancel (ConfirmDialogs card).
- **Scrim:** `rgba(0,0,0,.32)` light, `rgba(0,0,0,.6)` dark.
- **Title:** `title` role (16/24 600), its lines balanced. **Body:** `body` role. In both, a word longer than the line, such as a Project name with no spaces in Delete “{name}”? or Open “{name}”?, breaks where it has to (`overflow-wrap: anywhere` in the title, `break-word` in the body, which leaves its controls' widths as they are), so nothing runs out of the dialog sideways (ticket 0988).
- **Actions:** right-aligned, 8 apart. Confirm is primary, or danger-filled (`danger`, white text) for destructive actions; cancel is secondary.
- Escape and the scrim cancel. Focus starts on the `data-autofocus` control (else the first), is trapped inside and brought back there if it leaves, and returns to the opener on close, or to the strip button of the panel the opener was in.

**Info dialog (ticket 1388, design 2A · Centered panel Modal; `InfoDialog`):** help too long for a Tooltip, opened by an Info dialog button (Button card) or once by itself. It is this Modal at the panel width (560), centred over a scrim, with no new look:
- **Title:** what it explains, `title` role (the converter's Step info: the step's name, "Grid").
- **Body, in order:** an optional demo box (a still or a demo that plays once, `surface` fill, `radius-md`, the dialog's full width), then the overview paragraph (`body`), then one entry per section: the section's lowercase label (`label` role, `muted`) over its text (`body`), 8 apart, 16 between entries. It scrolls inside the Modal's own max height when it must; the converter's longest, Grid in Russian, fits an iPad in landscape without scrolling.
- **Two footers.** Opened by itself: the **Don't show again** Checkbox (Checkbox card) on the left, **Close** (secondary) on the right, one row; the tick is read only when the dialog closes, whichever way. Opened from its Info dialog button: **Close** alone, right-aligned. Close, Escape and the scrim close it either way; focus starts on Close and returns to the Info dialog button, or, when it opened by itself, to the panel's first control.
- **Arrives** as every Modal does (fade and 98% scale over `duration-base`, a fade under reduced motion); opened by itself it comes straight in with the step, no delay.

**Large (tickets 0646, 0756):** gone. The Convert image wizard was the only large Modal; it is an App page in the canvas box now (ConvertImage card, ADR 0086), so the Modal has three set widths, 420, 560 and the narrow one, and the picture's own. A page can open a confirmation over itself, which a popup could not (StackingOrder card).

Hand-written from DESIGN.md §5.13; static rendition. Preview copy is illustrative.
