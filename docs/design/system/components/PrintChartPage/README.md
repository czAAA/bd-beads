# PrintChartPage: the chart, and a page of the PDF that holds one part of it (`src/rendering/chartPage.ts`, `chartVector.ts`, `chartPageKey.ts`, `printPlan.ts`)

For working from at the craft table, so it must read in black-and-white print and zoomed in on a screen. Page 1 draws a chart that fits there the same way. Letters, empty positions, the ruler's numbers and trimming are rules of every chart: [Chart pages](../../printed-output.md#chart-pages) in `printed-output.md`.

## The plan

- **Whole on page 1** where the bead comes out at `print-bead-stretch` or more, up to `print-bead-max`. The stretch below `print-bead-min` is only to keep a piece on that one page. Strips come next (PrintStrips card).
- **Equal parts** otherwise: the fewest sheets that keep the bead at `print-bead-min`, then the largest bead those sheets allow, up to `print-bead-large`. Of plans that come out almost alike the one with fewer parts wins.
- **Cuts** move to a multiple of ten by the ruler's numbers, where the parts still fit at that bead on as many sheets and none ends up much smaller than the rest.
- **Two-letter Swatch letters** (past 26 colors) raise the smallest bead, so both letters read, and there is no stretch.
- **The key's height** is set once per PDF, from the page with the most colors, so the parts are the same height and the pages line up.
- **A whole chart** narrower than the page is centred; parts keep the left margin, so every part page shares it.

## Beads and letters

- **A bead** has its color and its own border, `print-line-cell` in `line-strong`. Neighbours share one hairline, so a staggered row is outlined bead by bead and nothing steps.
- **Round beads** fill their cells with the screen's corner (BeadBoard card), so two touching ones share the line too. The border is what shows a White one.
- **The letter** is bold and centred, `print-letter` on a bead of `print-bead-large` and scaled with it, a little larger for its bead when the bead is small. Two letters are squeezed (`--print-letter-squeeze`), and none is wider than its cell.
- **Its color** is `ink` or white by the bead's lightness (`--print-letter-balance`, where both contrast alike), so the choice holds on a gray-only printer.

## Lines, rim and rulers

- **No line runs inside the chart:** none at each fifth or tenth, no bold edge.
- **The rim** is the one line round it: `print-pad-line` in `faint`, corners `print-pad-radius`, `print-rim-gap` clear of the outermost beads, with no fill. No bead touches it: on a staggered side it runs straight and a row set in stands further inside.
- **Ruler numbers** stand outside the rim on all four sides, upright, in the `print-ruler` band, with no ticks. Every row and column has one, at most `print-ruler-fit` of its bead. A row's number is level with its letters.
- **A staggered chart's** column numbers stand over the first row's beads. A peyote chart's rows stand in two columns, `1&2` across both, in a wider band (Rulers card).

## Overlap

- A part repeats `print-part-overlap` columns or rows of the part before it, inside its own size, so it always fits its sheet.
- They are tinted `print-overlap-tint` toward white, their letters `muted` and their numbers `faint`; their borders stay.
- A `print-overlap-line` in `accent` stands where the part itself begins, through the rim and the rulers. In gray print the line is a mid gray and the tint stays lighter than the beads around it.

## Custom frames

- The parts tile the shape's rectangle. A bead stands at its own angle with its letter upright, and belongs to the part its centre falls in.
- **No rulers,** as its beads keep no rows and columns. The rim goes round it as round any chart.
- **A Fringe earring** has them: its top numbers its rows, its fringe the strands and rows, from the top-left of each earring's part. A side that is the chart's own has its numbers outside the rim, any other beside the part. A Looped fringe's loops are numbered at both ends, on the side toward the top alone, and again on a page their straight sides run on to.
- **With Empty grid on** an empty position is outlined in `faint` only where it lies wholly inside the trimmed rectangle, so no outline is cut.
- **Seams** are `print-line-five` in `field-line`.

## Round the chart

- **Header:** the technique word in `accent` and the title; under them, `muted`, the part's label (its own columns and rows, without the overlap) and the maker's name. At the right a mini map of the parts, the current one filled `accent`, and the page number, large. On a sheet of several parts each board has its label and the header leaves it out.
- **"Colors on this page"** under the chart: this page's colors, the overlap's too, in Swatch letter order across `print-key-columns` columns, each a swatch drawn as this chart's bead with its letter, one size whatever the chart's, and its name. No counts: those are Beads needed's. A page of very many colors ends the key with an ellipsis.
- **Footer:** the mark in `ink`, the date and time, and where the chart goes on: right, below, both, or the next page; or that this is the last part.
- **Nothing else:** no line on how to read the numbers, no chart style and no date in the header.
