# PrintPage1: page 1 of the PDF, the whole piece and Beads needed (`src/rendering/pageOnePage.ts`, `pageOneLayout.ts`, `overviewLayout.ts`)

The chart's first page, after the Cover page when there is one; for most pieces the PDF ends here. The rules it shares with every page, its name and grams among them, are in [`printed-output.md`](../../printed-output.md).

## Look

Top to bottom:

- **Title block:** the title in `ink`, "by" and the maker's name under it, then one tech line in `muted`: Technique, size, Bead, Estimated size. An empty name leaves out the title, an empty maker the "by" line.
- **The chart or the overview,** centred in the room between the title block and Beads needed, so a small piece sits in the middle of the page and not at the top of an empty one.
- **Beads needed,** at the foot of the page, right over the footer.
- **Footer:** the mark, "openbeads" and the date at the left, the page number at the right.

## The chart, where it fits

- Drawn as a chart page draws a part (PrintChartPage card), at the largest bead the room allows, or folded into strips (PrintStrips card).
- **Its room:** all of Beads needed stays under it while the table takes no more than two fifths of the page under the title block. Past that only the heading and first row are kept under it, the chart takes the rest, and the colors with no room go on list pages.

## The overview, where it does not

- The whole piece on the board (`print-board`), scaled to its room with no smallest bead and no letters. Beads needed takes no more than two fifths of the room.
- **Its rulers** have the first number and every fifth, or every tenth where the beads are small, in one size, with a hairline over the piece at each tenth. A peyote piece's stand in two columns, as on a chart. A Custom frame has none, but for a Fringe earring's (PrintChartPage card).
- **The chart parts** are marked on it: an `accent` line with a white keyline through the board and its rulers, the first number after each cut with an arrow in `accent-strong`, and a white pill on each part with its page. A part too narrow for the pill takes a short form.
- It has no rim: the board is its edge.

## Beads needed

One table, printed once.

- **Heading:** with the Bead's name, or without for an unknown Bead, over an `ink` rule. With Empty grid on and empty positions in the piece it ends in the key's one item for them, the cross as the chart draws it. With the switch off there is no cross to explain, so no item.
- **A row** is the color's letter swatch, its name with the hex in brackets, its code, its beads and its grams, on `line` hairlines. A color with no name shows its hex alone. A name too long is cut, the hex never. The code and grams columns are there only when a color has one.
- **One color to a row** where all of them fit under the chart that way, else two columns that read down. The chart's room is worked out from the two columns, so the chart is never smaller for a wide table.
- **Total** under an `ink` rule: how many colors, then beads and grams. The grams note follows it.
- With no colors it says that nothing is painted yet.

## List pages

Colors page 1 has no room for go on pages straight after it, before the chart pages: the title, small, over the same table in two columns. The Total and the note end the last of them.
