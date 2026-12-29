# BeadsTable: the one table of colors with their beads (`src/components/palette/BeadsTable.vue`, `BeadsTableRow.vue`)

Every place that lists colors with counts shows it, and the PDF draws the same rows, order, counts and Total on paper, the hex after the name (PrintPage1 card).

| Where | Buttons in a row | Ground (`--beads-table-ground`) |
|---|---|---|
| Colors used (ProjectPanel card) | Replace | `overlay-fill` |
| Beads needed in the ··· Frame popover | Replace | `overlay-fill` |
| Beads needed on the expanded sheet | Replace | `margin-fill` |
| Beads needed in the phone's Frame tools sheet | Replace | `elevated` |
| Convert image, Color by color (FoundColorRow card) | Change, Empty | `canvas` |

## Look

- **Heading:** the columns' names in `muted` under an `ink` rule. None over the buttons: their icons, Tooltips and names say what they are.
- **Row:** the swatch with its Swatch letter (`--swatch-letter`), name, code, count, grams, buttons, under a `line-soft` rule. Numbers are right-aligned with tabular figures. Convert image's has the picture's color and an arrow before the bead's.
- **Name:** the catalog's or the Palette's, its hex in a Tooltip; a color with none shows its hex. A long name wraps.
- **Code** and **grams** are columns only while a row has one.
- **Total:** the last row, under an `ink` rule: how many colors, the beads, the weight, its Info button.

## States

- **Hover** and **open** (its Replace strip or Change picker is) fill the row with `ink`, open the stronger, with a `line` edge in high contrast and its button pressed.
- **Replaced:** while the strip is open, a row whose color changed shows the old swatch, an arrow and the new one, with the new name (ReplaceColor card).
- **Pointed at,** a row traces its beads on the Canvas, or rims its color on Convert image's stage.

## Sizes and input

- **By the table's own width,** not the window's (`src/domain/beadsTableForm.ts`). Too narrow for one line, the code goes under the name and the grams under the count. Wide enough for several, the rows go side by side in blocks read down, each under its own heading, with one Total under them all. A short list makes fewer blocks than would fit.
- **The heading and Total stay in view** as the rows scroll, but in the Project panel, whose edges fade, they scroll too.
- **Every color is listed:** there is no way to show fewer.
- Rows are `panel-row-touch` tall, `panel-row-two-line` folded and `panel-row-two-line-touch` on touch.

## Accessibility

- The rows are a list, each a `group` named by its color and count, with the new color once replaced. The heading is hidden from a screen reader, as each row names itself.
