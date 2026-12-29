# StackingOrder

Which layer sits above which: the twelve `zIndex` tokens, from the canvas overlays up to tooltips.

- `z-canvas-overlay` 10, `z-chrome` 20, `z-context-bar` 30, `z-sheet` 50, `z-popover` 60, `z-toast` 70, `z-modal` 80, `z-tooltip` 90 (as `--z-*` in `src/styles/tokens.css`).
- A scrim sits one below its layer (39, 49, 79). Toasts are above sheets so a result is never hidden, and below modals.
- **The save ring and its label (tickets 0796, 0922, 1111):** the ring sits at the drawing area's top-right under Export; it and its open label are at `z-chrome`, over the beads, the Frame, the margin sheet and the rulers; under the Selection bar, the strip's panels, toasts and dialogs (SaveReminder card).
- One modal at a time; a confirmation opened from a sheet stacks above it and returns focus to it. Nothing inside the canvas box goes above `z-canvas-overlay`.
- **A modal is above every popup (ticket 1247):** the page's modal and its scrim open in the browser's top layer, after any popover already there, so no Menu, popover or Tooltip left open covers it. A popover whose own button asks a question closes first (the Frame settings popover's Reset progress). A boxed shell's modal stays inside its box, at `z-modal`.

Hand-written from the Phase C sign-off.

- **The Tool pill's colour popover (ticket 0726):** the colour popover is drawn in the app shell, outside the canvas box, at `z-popover`: over the Progress bar and the margin sheet, under toasts and a dialog opened from it (Report a bead color).
- **Menu and Project (spec 0440):** the dropdown is a popover at `z-popover`; Delete opens at `z-modal` after the panel has closed.
- **An App page is not a layer (ticket 0756, ADR 0085):** Convert image fills the canvas box in the Canvas's place, below every overlay in this list, with the editor's drawing area kept beneath it. Because it is not a modal, a confirmation ("Leave the converter?") opens over it at `z-modal`, and so can the Menu's dropdown at `z-popover`. Its Escape is the lowest layer: a panel or dialog open above it closes first.
- **The Radial toolbox (ticket 1064):** the ring is drawn in the app shell at `z-popover`, as the colour popover is: over the Canvas strip, the Tool pill, the Progress bar, the Selection bar and the Mirror bar, under toasts and dialogs. The canvas box never clips it (RadialToolbox card).
