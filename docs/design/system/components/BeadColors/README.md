# BeadColors: a Bead's Color catalog, searched and filtered, to add a color to the Palette (`src/components/palette/BeadColorList.vue`, `BeadColorFilters.vue`, `BeadColorFindRow.vue`, `BeadColorsEntry.vue`)

Only the codes that exist in the Bead's size (ADR 0072). Brand, Type and Size are not filters: the Bead chooser over the list picks the Bead (PaletteSwatches card).

## Where it is

- **Add another color,** its Bead colors tab.
- **The Replace color strip,** in the narrow form with its rows side by side; a press chooses the color (ReplaceColor card).
- **Convert image's Change picker** (FoundColorRow card), behind a button that names the Bead and opens the list under it. An Info button beside it says how close the colors are to the real beads. There the list opens with the converter's Finishes on.

## Look

- **Two layouts by the list's own width,** not the screen's. **Wide:** the filters in a column (`--bead-filter-column`, `surface`, `radius-lg`) beside the search, the count and the rows (`--bead-list-height-wide`). **Narrow:** a **Filters** button beside the search opens the same column under it, with a count badge while any are on; the rows are `--bead-list-height` tall.
- **A row:** the swatch, the code with its catalog in `control`, the family and Finish under it in `muted`, and a word on a discontinued code: they stay in the list.
- **Swatch:** a code whose color was made from its family and Finish, not read from a photograph, has a dashed `field-line` outline. One that was read is plain and says nothing.
- **In the Palette:** `press-fill`, a `check` and the words, found at a glance.

## Behavior

- **A press adds the code** and makes it the paint color; the list stays open. **A second press takes it out again,** as removing it in the Palette does, so it asks only when beads wear the color. In the Change picker, which has no removal, such a row is `aria-disabled`.
- **Held means this very code.** A code whose hex the Palette holds under another is free, and joins a shade apart (PaletteSwatches card).
- **Search** finds a part of a code or of a family name, or a code the way a shop writes it, partly typed too. The exact code comes first, then the codes it begins, then those it is part of, then family names, so the one being typed is on top.
- **Filters:** **Color**, a swatch per family (`--filter-swatch`), and **Finish**, a list (`--filter-chip-height`, `--filter-check`), each with only the values this Bead has, in the Brand's order.
  - Values within one add up; the two and the search narrow each other.
  - Counts are live: the rows a value would show with everything else that is on. At 0 it dims (`--swatch-faded-opacity`) and can still be pressed.
  - **Clear filters** shows while any is on, and keeps the search.
  - They are this list's own: gone when it closes or the Bead changes, never saved.
- **The count line** says how many codes match, and that only the first are shown where there are more than the list draws.
- **Wrong or missing color?** under the list, in every state, opens the FeedbackSheet's Report with the Brand and catalog filled in and a code: the row last focused, while it is still shown, else the paint color. It is the one accent-colored link, as it is the way out when a color is wrong. Only in Add another color.

## States

Each a `Note` where the rows would be, as they come and go: **loading** (`status`), **failed** (`alert`), and **nothing found**, which names what is on, offers Clear filters, and for a code the catalog has in other sizes says in which. A code of another catalog is simply not found.

## Accessibility

- A row's name starts with the words it shows, then says what a press does. An approximate color is said in the name.
- The filters are toggle buttons (`aria-pressed`) in a named group each, one Tab stop, walked by arrows, Home and End. Filters is a disclosure whose name counts what is on.
- On touch each Finish line is a `touch-target`, the lines touching.
