# PixelToBeadRatio (retired)

Retired in ticket 0747. Convert image no longer sizes a Schema by a Pixel to bead ratio: its Grid step sizes the grid by Grid size and Width, and pixel art stays exact where the Grid size is a whole number of pixels (ConvertImage card, step 3). The result line this card used to describe is now the converter panel's.

The card stays only so links to it still land. Its values (`--ratio-chip-min`, `--ratio-bead-width`, `--ratio-bead-height`) went from `bundle.css` and `src/styles/design-values.css` with ticket 0747's build.

Was: presets 1:4, 1:2, 1:1, 2:1, 4:1, 8:1 and Custom as chips, a drawn explainer and the shared result line (ticket 0646, spec 0645).
