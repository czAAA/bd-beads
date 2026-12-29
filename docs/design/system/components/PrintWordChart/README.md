# PrintWordChart: the written rows a weaver follows beside the chart, on the PDF's last pages (`src/rendering/wordChartPages.ts`, `src/domain/wordChart.ts`, words in `src/rendering/printText.ts`)

Printed while the Export panel's **Word chart** switch is on, whatever Letters says, and never as a PNG. A row's number is the one the ruler gives it, and the rows written are the trimmed chart's: [`printed-output.md`](../../printed-output.md).

## Look

- **Header:** Technique, title and maker in one `muted` line; under it "Word chart" and **this page's own rows** in `accent`, never the whole piece's. At the right the page number, as on a chart page.
- **Color key** on every page: a strip as wide as the page, outlined like a chart's rim and with no fill. It holds each color's letter swatch and name in Swatch letter order, then the empty swatch where the piece has empty positions. The strip grows by a line of colors at a time.
- **Notes** under it, `muted`: where row 1 is, how the rows read, and what a run is.
- **Footer:** the mark, the date and time, and which rows follow on which page. Nothing on the last.

## A row

`print-word-row` type, `print-word-pitch` apart, left to right:

1. **A tick box** (`field-line`), to mark a row done.
2. **Its number,** the heaviest text in the row. A Drop's block or peyote's first strand is one line with one label (`5&6`, `1&2`).
3. **(L) or (R)** in `muted`, for rows worked back and forth: the side the row starts at.
4. **The runs:** a count, then its bead's letter swatch, the key's own. An empty position has the empty swatch. No letter beside it and no comma: every run ends in a bead, so a row reads as counts and beads.

A hairline runs under each row, a stronger one under every fifth, so rows can be counted as on the chart. There is no count of a row's runs: a weaver doesn't work from it.

## Columns and wrapping

- **Two columns,** `print-word-gap` apart with no line between, where the longest row fits half the page. They read down the left, then the right. Otherwise one. One decision per PDF, so its pages match.
- **A long row** wraps at a run and hangs from where the runs start. A row never splits across columns or pages.
- **Never parted:** a run from its swatch, a pair or a stack from its brackets, a side from the `|` that ends it.

## How rows read

- **(L) and (R)** are on peyote, brick stitch, a Kite and a Fringe earring's brick stitch top. They alternate from the first row written, as each row starts where the one before ended. That first is (L), but (R) on an even peyote count whose row 3 starts at the left.
- **A piece lying sideways:** its rows run down the picture, so the notes say top and bottom for left and right. The letters stay.
- **Peyote** starts with `1&2`, the first strand, woven in one pass, even where the Frame's own first lines are trimmed away. The notes say whether the count is even or odd.
- **A start in the middle** (brick stitch, from its widest row): the rows count up to the top and go on below the widest one. The first note says so. Over the first row of the second half, never apart from it, a line says to go on with the other end of the thread; that row has row 1's letter again.
- **A Drop on brick stitch** is written stack by stack, each in brackets, its beads in the order they go on the needle. A line wraps between stacks. A block of one bead row has no brackets. The first block is the ladder, its stacks worked there and back in turn; on later lines the stacks start from the nearer and the farther bead in turn. A note says that other ways to make the ladder may change its order.
- **A Selection's** pages may skip rows, and their titles then name the runs of rows they hold.

## Custom frames

One line for each pass of the Row order, numbered from 1 and led by the pass in words. The notes say where it starts, in place of the edge row 1 is at. Parts come in making order, then the joins, each on its own line.

- **Parts worked in rounds** (Triangle, Warped Square, a Kaleidocycle's triangle, a Star's square) are written a side at a time, each from its corner pair in brackets, its beads in the order they are picked up, with ` | ` between sides. Round 1, the ring, is a plain run. Each side is written out, never "×4": the weaver follows the beads one side at a time. The bracket and the bar are plain `ink`, so they read in one ink.
- **A Kite** is worked back and forth from its point. Its middle pair is in brackets like a corner pair, between the two wings.
- **A Fringe earring's** top comes first, then its strands from the left, or its loops from the outermost in, their base beads counted from the left. A Diamond, an Arrowhead or a Long diamond top starts at its widest row (a Long diamond the lowest of them), up and then down. A brick stitch top has the letters and the other-end line above; a loom top, strands and loops read one way and have none.
- **A pair of earrings** is written once with a note to make it twice when the second is an exact copy of the first, else both in turn. A Slanted fringe's second is its mirror, never a copy.
- **A Kaleidocycle** notes that the chart is one face, and which part of the whole that is.
- **What a bracket and a `|` mean** ends the notes wherever a row has them.
