# Modal: a centred dialog over a scrim (`AppModal`, `ConfirmModal` and `InfoDialog` in `src/components/ui/`)

## Look

- `overlay-fill`, `radius-lg`, `elevation-3`; in dark and high contrast an edge in `line-strong`. The scrim is `--scrim`.
- **Width:** `--modal-width` for a question, `--modal-width-narrow`, `--modal-width-panel` for something to read. **A picture's** is as large as the picture, up to the screen: its header stays, with a Close button, and the picture scrolls under it (Academy card, Enlarge).
- **Title** in `title`, **body** in `body`. A word longer than the line, such as a Project's name, breaks where it has to.
- **Actions:** right-aligned, Cancel (`secondary`) left of the answer. The answer is `primary`, or `danger` where it destroys something. More than one answer: a split button (ConfirmDialogs card).

## Behavior

- Escape and the scrim cancel. A question that demands an answer ignores a press on the scrim.
- **Focus** starts on the control marked for it, else the first, is trapped inside, and returns to the opener, or to the strip button of the panel the opener was in. On touch it never starts in a text field, so the keyboard waits for a tap.
- It fades in with a slight growth over `--duration-base`.

## Info dialog

Help too long for a Tooltip, opened by an Info dialog button (Button card) or once by itself. It is the Modal at the panel's width.

- **Body:** an optional demo, an overview, then one entry per section, under that section's own label.
- **Opened by itself** it has a **Don't show again** Checkbox left of Close, read whichever way the dialog closes. Opened from its button it has Close alone. Focus starts on Close.

## Accessibility

`role="dialog"`, or `alertdialog` for a question, `aria-modal`, named by its title.
