# Rulers: the row and column numbers around the Pattern (`src/rendering/rulers.ts`, `rulerScale.ts`, `rulerRenderer.ts`)

A press on a number selects its row or column, so a ruler is a control too. Sizes and thresholds are constants in those files, at 100% zoom.

## Look

- **Type:** the `ruler` role, larger under `bp-tablet`. Every 5th number, as counted, is bold in `body`; the rest are regular in `ruler`.
- **The current pass's number** is bold in `canvas` on a `marker` pill, and wins over the 5th's style. The pill glides to the next number on Row done ([interaction-and-motion.md](../../interaction-and-motion.md), Row progress).
- **Column numbers from 100** stand a quarter turn and read upward, so three digits take no more width than two. Row numbers are always horizontal.
- **Ruler dots:** a bead without a number has a dot on the numbers' line, a larger one in `body` at every 5th. Where beads are very small only the 5ths have one.
- **Placement:** along the **left and the top as seen on screen**, at every Canvas turn and for a Frame lying turned. The numbers of one side stand in one straight line just off the Frame's line or the piece's rectangle, each on its own bead, outside the beads.
- **Contrast:** on every Canvas background and margin color the numbers and dots keep text contrast ([accessibility.md](../../accessibility.md)); the 5ths are stronger.

## Behavior

### Whose rulers

- **A piece area** of more than 4 beads on the Canvas has its own, counted from 1 at its top-left corner.
- **Piece areas:** a piece whose bounds, with one bead round them, overlap, lie inside or touch another's joins it, until none do. So a large piece never shows a smaller one's rectangle inside its own, and pieces with one empty bead between them are one area. Areas join and part as beads are painted; the one being drawn has a `muted` rectangle.
- **A Frame** always has its own, at its margin sheet's scale and in the margin's color. A bead the Frame or its margin covers is not drawn and not counted, so it has none.
- **The Rulers toggle** (or `R`) is the pieces' alone: off hides their numbers and their rectangles. It is off until switched on, is kept on the device, and is disabled while the Canvas has no bead.

### Which way they count

- **Columns, and a piece's rows,** count as a page is read, left to right and top to bottom as seen. They never follow a turn.
- **A Frame's rows** are numbered in the order they are woven, 1 the first, whichever side that puts it on. The counter, the printed chart and the Word chart give the same number. An empty edge row has none.

### How many are drawn

- **Ruler step:** the smallest of 1, 5, 10, 50, 100 and so on that leaves every number clear of the next.
- **The first and the last in view are always drawn,** whole and clear of what covers the drawing. A stepped number too near either gives way.
- **The current row's number** is drawn whatever the step; numbers too near it give way.
- **Under 50% zoom** a ruler has only its first and last number, with dots between. An expanded Frame's keeps its step.
- **Scale:** numbers, gaps and dots grow and shrink with the zoom, less than the beads do and only between two limits, so rulers look alike at every zoom. On an expanded Frame the numbers' size follows the bead at the fit and stays while zooming.

### Peyote's two columns

A line of the picture holds two rows, so a Frame's row numbers stand in two columns (two rows above a Frame lying sideways, close together on its sheet to stay clear of the facts): `1&2` for the first line, then each row's number level with its own beads, even rows in the inner column. A step skips whole lines. The pill is on the one row you are on. The PDF has the same two columns.

### Room for the needle

- While row marks show, a Frame's row numbers on the left stand far enough off for the needle (BeadBoard card, Current row marks), whichever end the row starts from and after the last row too, so they never move as rows go.
- **A line runs from the current row's number to the row's nearest bead,** `marker` with a case, stopping at the needle, and is left out where it would be a stub. None on a Frame lying sideways.
- **A Frame lying sideways** has its row numbers on top, with no room for that: the needle is smaller and only the current number moves past it. Expanded, the fit keeps the room.
- A strand's or a loop's current number moves past the needle; a number it would lie over gives way.

### A Fringe earring's part rulers

- **The only rulers a Custom frame has.** The top numbers its rows; the fringe its strands, from the left as seen, and its rows. Both behave as a Frame's.
- No line goes round a part. The strand numbers stand in the space between top and fringe, clear of the Seam; that space is left out of the Estimated size.
- **Under a Diamond top** each strand's number stands over its own first bead, so the numbers step down along the Seam, and the top's row numbers stop before the fringe's begin.
- **A pair's second earring** numbers its rows in the gap between the two.
- **A Looped fringe** numbers its loops alone, 1 the outermost, over both ends; an odd Width's middle strand has the last number, once. The step leaves out the same numbers at both ends, and the pill is on both.

## Sizes and input

A press anywhere on a ruler picks the nearest bead along it, a number under the pointer its own, so it works where a bead is 2px.
