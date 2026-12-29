# FoundColorRow: one found color, what it became and how to change it (`src/components/import/FoundColorRow.vue`)

The rows of Convert image's Color by color step, most beads first, in the shared table (BeadsTable card), which has the columns, the Total and the folded form. Pointing at a row shows its color on the stage (ConvertImage card, Step 6, Color by color).

## One row per bead color

- **Found colors that become the same bead color share a row,** their beads added up, so the rows are the colors Beads needed will list. Those left out are joined by the bead color they matched. Under the picture's own colors every found color has its own row.
- **Change, Keep exact and Empty act on every color of the row.** Keep exact gives each its own color again, so they part into rows.

## Look

- **Two swatches** (`--found-swatch`, a `swatch-edge` inset), an arrow between: the picture's color, then the bead's. The colors of a joined row are equal upright bands on the one swatch. The arrow goes in the folded form.
- **Left out:** the bead's swatch is `bead-empty` with a dashed `field-line` edge.
- **Approximate:** a dashed `field-line` outline and a Tooltip, only on a catalog's code whose color wasn't read from a real bead (BeadColors card), never on the picture's own, kept or left out color.
- **A note under the name,** `muted`, says what the maker did: kept it exact, remapped it or left it out. None on a color as matched, or where the joined colors differ.

## Behavior

- **Change** opens the picker, **Empty** leaves the color out. Each is `ink` with a `canvas` icon while its choice holds, Change also while its picker is open. Empty pressed again, or Change pressed again with the picker closed, **puts the row back to its match.**
- **A choice survives a change of source:** it is applied after the match, so only the other rows are matched again.
- **The picker opens in the row,** under it, one row at a time, and scrolls into view. It is not over the page, so a press elsewhere goes through and leaves it open.
- **A pick applies at once and the picker stays open,** also when the pick joins two rows. Close, Escape or Change closes it.
- **It is the Tool pill's color popover body** (ToolPill card, Color popover), so changing a color works as it does when painting, but for:
  - **Keep exact** in its head, a toggle that takes the picture's own color as a Custom color;
  - its Palette, which is the new Project's: the Brand's built-in colors, then every color the conversion uses;
  - no Edit Palette and no Swatch letters, as that Palette isn't made yet, and no Pick color from canvas, as the stage's eyedropper leaves colors out;
  - Custom color as the last tile of the grid, and the Bead's catalog under it (BeadColors card), opened with the converter's Finishes on; a change there is this list's alone.

## Sizes and input

- On touch a finger held on a row rims its color until it lifts, so the row selects no text and opens no callout. A press on a button is the button's own.

## Accessibility

- A row is a `group` named by its picture colors' hexes, what they became and its beads; an approximate color is said in the name. The swatches and the arrow are hidden.
- Change and Empty are toggles (`aria-pressed`), Change with `aria-expanded` too. Closing the picker gives focus back to Change.
- On an `ink` button the focus ring is `--focus-ring-lit`, inside its edge.
