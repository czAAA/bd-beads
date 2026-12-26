# BeadsTable

The one table of colors with their beads (ticket 1505): Page 1's Beads needed (PrintPage1 card) on screen. Every place that lists colors with counts shows this table, with the same columns, type and Total; only Convert image has a second swatch.

| Where | Buttons in a row | Ground |
| --- | --- | --- |
| Project panel, Colors used | Replace | `overlay-fill` |
| ··· Frame popover, Beads needed | Replace | `overlay-fill` |
| Expanded sheet, Beads needed | Replace | `margin-fill` |
| Phone's Frame tools sheet, Beads needed | Replace | `elevated` |
| Convert image, Color by color (FoundColorRow card) | Change, Empty | `canvas` |

The PDF draws the same table on paper: the same rows, order, counts, grams and Total, with no buttons and with the hex after the name.

- **Heading:** "Color | Code | Beads | Grams" in `meta-small` `muted`, lower case, under a 1px `ink` rule. No words over the buttons: their icons, Tooltips and names say what they are. It is `aria-hidden`, as each row names itself. It stays at the top while the rows scroll under it.
- **Row:** 1px rule above (`line-soft`; `margin-line` on the expanded sheet), `panel-row-touch` tall, `panel-row-two-line-touch` on touch. The 20px swatch with its Swatch letter (`--swatch-letter`), the name in `body`, the code in `meta` `muted`, the count in `meta`, the grams in `meta-small` `muted`, right-aligned with tabular figures, then the 28px icon buttons.
- **Name:** the catalog's name or the Palette name, with the hex in a Tooltip. A color with no name shows its hex, in DM Mono. A long name wraps, hyphenated, 4px clear of the rules.
- **Code** and **Grams** are columns only while a row has one. Grams have one decimal always, "1.0 g", on screen and on paper.
- **Total:** the last row, under a 1px `ink` rule: "Total · 8 colors" in `control` 700, then "978 beads · ≈ 10.6 g" in `meta` at the end, with the weight's Info button after it. It stays at the bottom while the rows scroll, but in the Project panel, whose edges fade, it and the heading scroll with them. Every color is listed: there is no "Show all colors".
- **Folded:** where one line has no room (200px, and 56 for codes, 64 for grams, 40 for each button, 48 for the picture's swatch) the code goes under the name and the grams under the count, `panel-row-two-line` tall. It goes by the table's own width, not the window's.
- **Side by side:** where the table is wide enough for more than one, the rows go in equal blocks read down, 24px apart, each under its own heading, at least three rows in a block. One Total runs under them all.
- **Hover** fills the row `ink` at 6%. **Open** (its Replace strip or Change picker is) fills it `ink` at 10%, a 2px `line` edge in high contrast, its button pressed.
- **Replaced:** while the strip is open, a row whose color was replaced shows old swatch, `arrow-down` turned, new swatch, and the new name (ReplaceColor card).
- **Pointing at a row** traces its beads on the Canvas (ticket 1473), or rims its color on Convert image's stage (ticket 1356).
- **Screen readers:** the rows are a list, each a `group` named "{name}, {count} beads", or "{old} to {new}, {count} beads".
