# PrintStrips: several boards of one chart on a sheet, for long thin pieces and small parts (`src/rendering/printPlan.ts`, drawn by `chartVector.ts`)

Each board is a chart as the PrintChartPage card has it, with its own rim, rulers and overlap.

## Strips on page 1

- **When:** the whole chart would print under `print-bead-large`, and folding it gives a clearly bigger bead. A bracelet is the usual case; two layouts that come out almost alike take the one with fewer cuts.
- **How:** equal parts, side by side for a tall piece and stacked for a wide one, so the whole chart stays on page 1.
- Strips are lettered and numbered like parts. Each repeats `print-part-overlap` rows or columns of the one before it.

## Parts that share a sheet

- Parts of a chart that prints on several sheets share one where they fit at the PDF's bead, in reading order. The bead is the same on every sheet.

## Both

- **The label** over each board names the part and its own columns and rows by the ruler's numbers, without the overlap.
- **One ruler number size** for all the boards on the sheet.
- **One key** a sheet: Beads needed on page 1, "Colors on this page" on a chart page.
