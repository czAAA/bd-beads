# PrintWordChart

The Word chart pages of the PDF, after the chart, only when the Word chart switch is on in the Export panel (ticket 0916; named Row by row until ticket 1513): the written rows a weaver follows beside the chart (tickets 0574, 0586; glossary: Word chart). There is no Word chart PNG.

Signed off in the design session of 2026-10-27 (the claude.ai canvas "Printed chart pages"). Sizes are on A4 portrait, measured from the page's top left corner; colors are tokens. The page is a picture like the list pages (300 dpi, 150 where the device cannot allocate it).

## Header

- Line 1, baseline 14 mm: "loom · {name} · {maker}" in DM Mono 7.5 pt `muted` (an empty name or maker is left out with its " · ").
- Line 2, baseline 22.4 mm: "Word chart" in Inter 600 16 pt `ink`, then 1.6 mm, then **this page's rows** ("1–82", "83–120"), from the first line's first row to the last line's last row (peyote's "1&2" line starts the range at 1) in Instrument Serif italic 17 pt `accent`. Never the whole Schema's range.
- Right: the page number as on PrintChartPage (Inter 600 18 pt, "/ 9" in DM Mono 8 pt `muted`, baseline 18.6 mm).

## Color key

- On every Word chart page: a strip 26.5 mm from the top, the full content width (190 mm), outlined like the chart pad (0.2 mm `faint`, corners 2 mm, no fill). It is 8 mm tall for one row of colors and grows 4.5 mm for each further row.
- In it, the colors in Swatch letter order, 31 mm apart, starting 3 mm in: a 3 mm swatch drawn like a chart bead (fill, 0.1 mm `line-strong` edge, its letter on it by PrintChartPage's white-or-black rule), then 1.6 mm, then the name in Inter 400 7 pt `ink`. When the Schema has empty positions, the last item is an empty swatch (0.1 mm `line-strong` edge, no fill) carrying the chart's small `faint` cross, then "empty" (ticket 0963).
- Under the strip, 6 mm below its bottom edge: one line in Inter 7.5 pt `muted` saying where Row 1 is and what a run is ("Row 1 is at the top of the picture. All rows read left to right. A run is a count and a bead: 2 ▢ is two beads of C.", the mark drawn as an outlined 2.6 mm swatch with the letter C, ticket 1096; `src/i18n/<locale>/frame.ts`). Peyote, brick stitch and a Kite say what the marker is in place of how rows read: "(L) starts at the left, (R) at the right." Where the rows run down the picture (Row 1 at its left or right, a pattern lying sideways) the two lines are "(L) starts at the top, (R) at the bottom." and "All rows read top to bottom." (ticket 1503); the letters stay. Peyote adds "Even count" or "Odd count".
- With Black and white on (ticket 1096), every swatch, the key's and each run's, is its bead's tone inside a black hairline, its letter black, or white on solid black (PrintBlackAndWhite card).

## Rows

- The first row's top is 3.4 mm under that line (44 mm on a page with a one-row key). Rows are `print-word-pitch` (5.6 mm) apart.
- Each row, left to right:
  1. A tick box: a 2.8 mm square, 0.2 mm `field-line` outline, corners 0.4 mm, its top 1.4 mm below the row's top.
  2. The row number in DM Mono 500 `print-word-row` (10 pt) `ink`, right-aligned 11.5 mm from the box's left edge ("1&2" fits).
  3. The (L) or (R) marker, for peyote, brick and a Kite's rows only, in DM Mono 10 pt `muted`, 1 mm after the number. The runs follow it.
  4. The runs, from 13.5 mm after the box's left edge (2 mm further with a marker). **Each run shows its bead** (ticket 1096; until then "3A, 7B, 2×", the 0574 notation): its count in DM Mono 400 `print-word-row` (10 pt) `ink`, then 0.6 mm, then **the bead's swatch**, the key's own (3 mm, drawn like a chart bead: its fill, a 0.1 mm `line-strong` edge, its Swatch letter on it by PrintChartPage's white-or-black rule), its middle on the middle of the digits. No letter is written beside it and no comma follows: the next run starts 2.4 mm after the swatch. **An empty position has a swatch too**: the key's empty swatch (the 0.1 mm `line-strong` edge, no fill, the chart's small `faint` cross), where the `×` was (ticket 0963). So every run ends in a bead-shaped mark, and a row reads as counts and beads: "53 ☐ 2 ■ 40 ☐". Below, `2A` stands for a count and A's swatch.
- Text baseline: 3.9 mm below the row's top.
- A hairline under each row, across the column: 0.15 mm `line-soft`, and under every 5th row 0.2 mm `line-strong`, so the rows can be counted as on the chart.
- The number of runs on the right is gone: it is not something a weaver works from.
- A row too long for its column wraps at a run, with a hanging indent at the runs' start; the wrapped line adds one pitch. A run never splits from its swatch. A row never splits across columns or pages.
- **A Custom frame** (ticket 0594): one line per pass of its Row order, numbered from 1, the runs led by the pass in words ("Round 3: 2A 1B", "Part 2, round 1: 4A", a join on its own as "Zip 1–2"); no (L) or (R) but on a Kite's rows and a Fringe earring's brick stitch top (both below). The notes say where it starts ("Round 1 is at the centre…", "Row 1 is the pair at the point…", or parts in making order then the joins; a Looped fringe's that its loops go from the outermost in, each left to right, its lines "Loop 1, base beads 1 and 10", ticket 1436; a Diamond or an Arrowhead top's that Row 1 is its widest row, the rows going up from it and then down, tickets 1433, 1434; a Long diamond's that it is the lowest of its widest rows, ticket 1435; on brick stitch each also says the rows go back and forth, ticket 1510) in place of the edge Row 1 is at.
- **A Drop, stack by stack** (ticket 1509): on brick stitch with a Drop of 2 or more, a line's runs are its block's stacks, each in the brackets a corner pair takes, its beads in the order they go on the needle: `(1A 1B) (2A) (1B 1A)`, a stack of one color one run. The brackets are a space apart, a line wraps between them and never inside one, and a block of one bead row has none. The first block is a ladder, its stacks toward the next block and back in turn, the last one toward it; on a later line the first stack is nearer bead first and every other one farther bead first. A plain Frame and an earring's top alike. When any line has stacks the notes end with "A bracket is one stack, its beads in the order you pick them up. Other ways to make the first row, the ladder, may change the order inside its stacks."
- **A round side by side** (ticket 0873): a round of a part worked in rounds (Triangle, Warped Square, a Kaleidocycle's triangle, a Star's square) starts with its corner pair after the step-up and is written a side at a time: the side's corner pair in brackets, `(2A)` for two beads of A, `(1A 1B)` for two colors in the order they are picked up, then its singles' runs, the sides apart at ` | ` ("Round 3: (2A) 1A | (2A) 1A | (2A) 1A | (2A) 1A"). The bracket and the bar are plain DM Mono 400 `ink`, like the counts, so they read in black and white; a closing bracket stands 0.6 mm after the swatch. A pair stays in its brackets and the `|` with the run that ends its side, so a wrapped row never splits a pair or starts a line with a bar. Round 1, the ring, is a plain run ("Round 1: 4A"). When any row has a pair the notes end with what a pair and a `|` are ("(2A) is a corner pair: two beads picked up together. A side ends at |."). Each side is written out, never "×4": the weaver follows the beads one side at a time.
- **A Kite's row** (ticket 0874): worked back and forth from the point, so each line carries (L) or (R) after its number as peyote's do (row 1 (L), row 2 (R) …), and its middle pair, the spine pair, is in brackets as a corner pair is, `(2A)` or `(1A 1B)` in the order picked up, between the runs of the wing it starts on and of the other: "Row 1: (2A)", "Row 3: 1A (2A) 1A", "Row 5: 2A (2A) 2A". The notes say "Row 1 is the pair at the point; the rows go back and forth.", what (L) and (R) are, and end with what the middle pair is.
- **A Fringe earring's brick stitch top** (ticket 1510): its rows are worked back and forth, so each carries (L) or (R) after its line number as a plain brick stitch row does, and reads in that order: the base row (L), the next (R), and on up to the point. Under the widest row of a Diamond, Arrowhead or Long diamond top the first row is (L) again, with "Go on with the other end of the thread, at the first bead of row 1." above it, as after a start in the middle (below); the second earring of a pair says its own first row's number. A turned Frame keeps each row's first bead: the letter follows how it lies, and where the rows run down the picture the note says "(L) starts at the top, (R) at the bottom.". The notes say "Row 1 is the top's base row; the rows go back and forth up from it. Then each strand from the left, top to bottom." (or the widest row's wording, up and then down; a Looped fringe's loops in place of the strands). A loom top, the strands and the loops carry no letter, and a loom top's note still says each row reads left to right.

**Trimmed to the beads** (ticket 1128): the Word chart writes the trimmed chart (PrintChartPage card): only the rows from the first bead to the last, each across the trimmed chart's columns only, so a row starts and ends where the chart does and its empty runs are the ones inside the drawing. A Custom frame's rounds and rows are written whole.

**The ruler's numbers** (ticket 1129, signed off in ticket 1123; ticket 1508): each row carries the number the chart's ruler gives it, 1 the first row woven, so a maker reads one number for a row on screen, on the chart and here; the page title's range ("Word chart 1–30") and the footer use the same numbers. The rows count up however they lie, and the note under the key says where the first is ("Row 1 is at the bottom of the picture."). (L) and (R) alternate from the first row written, which is (L), but (R) on an even peyote count whose row 3 starts at the left: every row starts where the one before it ended (ticket 1487). Peyote starts with "1&2", the first strand, woven in one pass even where the Frame's own first lines are trimmed away, then 3, 4…; a brick stitch Drop's block is one line, "5&6".

**A start in the middle** (ticket 1507; brick stitch starts at the widest row): the rows count 1, 2, 3, 4 up to the top, then 5, 6, 7 below the widest. In place of the edge Row 1 is at, the first note says "Start at row 1 and work to the top of the picture. Then go on from row 5 with the other end of the thread." (the edge following the turn). Above row 5, inside its column and never apart from it, stands a line in the notes' style (Inter 400 7.5 pt `muted`, 3.4 mm a line, wrapped to the column): "Go on with the other end of the thread, at the first bead of row 1." Row 5 carries row 1's (L) or (R), and the rows after it alternate from there. A page's title and the footer before it name its rows in one run.

## Two columns

- When the longest row's line (number, marker and runs) fits **91 mm**, the page runs in two columns: the left from 10 mm, the right from 109 mm, a `print-word-gap` (8 mm) gutter between them, **no rule** between them. The rows read down the left column, then down the right.
- Otherwise one column, 190 mm wide, with the same row parts.
- One decision per PDF: all Word chart pages of a Schema have the same columns.
- Rows per column: as many whole rows as fit between the first row's top and 277 mm (41 on a page with a one-row key). A two-column page holds twice that ("Word chart 1–82").

## Footer

- As on PrintChartPage: the mark, "openbeads", and the date and time on the left. On the right, "Rows 83–120 on page 8 →" when the rows go on, nothing on the last page (writing.md).

## Acceptance

A build agent checks on a 35 × 120 loom bracelet and a 100 × 100 loom Schema, Word chart on:

- [ ] No `_instructions` PNG is made. The Word chart pages are the last of the PDF.
- [ ] Each page's title names its own rows: 35 × 120 gives "Word chart 1–82" then "83–120".
- [ ] 35 × 120 runs in two columns of 41 rows each (left x 10 mm, right x 109 mm, no rule between them). 100 × 100 runs in one column.
- [ ] Rows are DM Mono 10 pt with a 5.6 mm pitch: the tick box, then the number (500, right-aligned), then the runs. No run count.
- [ ] Each row has a `line-soft` hairline under it, and every 5th row a `line-strong` one.
- [ ] A row never splits across a column or a page. A wrapped row indents to its runs.
- [ ] The color key strip is an outline with no fill, its swatches drawn like chart beads with their letters, and the cross listed as "empty" when the Schema has empty positions.
- [ ] Peyote's first line is "1&2". Peyote and brick lines carry (L)/(R) in `muted`.
- [x] Each run is its count and its bead's swatch with its letter, an empty position the empty swatch; no letter beside it and no comma; a run never splits from its swatch when a row wraps (ticket 1096).
- [ ] A 5-round Warped Square in one color reads "Round 1: 4A", "Round 2: (2A) | (2A) | (2A) | (2A)", "Round 5: (2A) 3A | …" four sides; a Fringe earring reads as before (ticket 0873).
- [ ] A 5 × 4 brick stitch Frame with a Drop of 2, lettered row by row from A to T, reads "(P K) (L Q) (R M) (N S) (T O)", then "(J E) (D I) (C H) (B G) (A F)", each letter its count of 1 and its swatch (ticket 1509).
- [ ] A 5-row Kite in one color reads "1 (L) Row 1: (2A)", "2 (R) Row 2: (2A)", "3 (L) Row 3: 1A (2A) 1A", "5 (L) Row 5: 2A (2A) 2A" (ticket 0874).

The earlier card (whole-range title, runs count, key strip on `print-board`) is in git history.
