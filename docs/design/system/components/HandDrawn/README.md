# HandDrawn: the Academy's ink-sketch drawing style (`src/academy/handDrawn.ts`, `HandDrawnDelica.vue`)

A fine-liner outline over flat marker color, so the Academy's pictures look drawn by a hand, not built from boxes. The strokes and their
widths are in `src/academy/handDrawn.ts` and the `--hand-drawn-*` and `--drawing-*` values; this card says what they are for.

## Where it goes and where it doesn't

- **The Academy only:** its Drawings, the stage path of the index, and the circles on its screenshots. Never in the editor, an export, the
  Homepage or a panel.
- **For what the app doesn't draw:** a bead from its side, thread, a needle, a clasp, hands, a woven piece. A demo is not an illustration: it
  shows the editor's own parts exactly as they are, never sketched ([Academy card](../Academy/README.md), Demo).
- **Every drawing is decoration** ([accessibility.md](../../accessibility.md#screen-readers)): the words beside it say the same.

## The recipe

Back to front, drawn at 1:1 in CSS px:

1. **Fill:** the subject's color, flat, a little right of and below the ink, as marker laid under a pen line.
2. **Hatching** on the shadow side, away from the light (a bead's lower curve): four short leaning strokes, each a little different, in the fill mixed
   with `bead-seam`.
3. **Inner lines** that describe form (a Delica's two flat end rims): thin `ink`, a little curved, never ruler-straight.
4. **Gloss:** one short curved `ink` stroke near the top.
5. **Outline:** `ink`, round caps and joins, through key points each nudged a little, smoothed into curves. It stops short of where it began, and two or three
   strokes run past a corner, as a quick pen does.

- **Colors:** role tokens and `color-mix()` of them. The beads and the thread have their own tokens (Palette: Sea glass, Thread).
- **No** gradient, shading, glow, drop shadow or motion. A drawing never animates.
- **True proportions:** a Delica 11/0 from its side is a short cylinder a little taller than it is long, with flat ends and soft corners.
- **One stroke width at every size:** a larger subject gets more points, not thicker lines.
- **Fixed seeds:** a drawing is the same each time it is drawn.

## Drawings

A **Drawing** is a figure in an Article, `::drawing[name]`. Delica 11/0 is its bead, except in Every size of a shape. A name with no
drawing fails a test, so none is shown blank. One wider than the screen scrolls sideways.

### Always light

The owner's rule for the whole Academy: a Drawing has **no dark version**. In light, dark and high contrast it is the same picture in the light
theme's colors, on a **light sheet**: the class `light-sheet` gives its element the light tokens whatever the theme.

- **In an Article:** the sheet is `page-ground`, as wide as the column, `radius-lg`. In the light theme it is the page's own color, so only the
  other themes show its edge.
- **Enlarged:** a sheet of `canvas` in a dialog that itself follows the theme.
- **On a card:** the picture's light `board`.
- **Design a Drawing in light only.** The index's stage path is a control, not a Drawing, and follows the theme. So do pictures of the app.

### One pen

Every bead is the same drawing, the recipe with one fixed seed, stamped; across a Drawing only its color changes. No tilt, and no alternate pens by
position: full uniformity is the point. Beads on a row stand `--drawing-bead-pitch` apart, so the thread shows between them.

A **bare** bead is its fill and outline alone. It is used where a thread is drawn over the beads (One run over the beads, Beads on the grid), as
hatching, rims and gloss would fight the thread. The beads of a whole piece are plain too (Zip the ends, Add a clasp).

### Palette: Sea glass

The colors, their Delica codes and their roles are the Academy card's ([Bead colors: Sea glass](../Academy/README.md#bead-colors-sea-glass)):
`drawing-bead` (base), `drawing-bead-this` ("this one") and `drawing-bead-second` (second). They are the beads' own colors, the same in every theme.

- At most one "this one" per Drawing.
- A number on a bead is `bead-seam`, at least 4.5:1 on each of the three.

### Thread

- `drawing-thread`, `--drawing-thread-width`, the same everywhere: into each bead, in its dashes, at the needle, and on the stage path. Never `ink`,
  which would vanish into the outlines, and never a bead color.
- At least 4.5:1 on the page, because loop numbers are drawn in it.
- It wavers gently, never a ruler line. It passes behind the beads and through each hole, and shows a little over the fill at both ends of the hole,
  so it is seen to go in and come out. It has loose tails past the first and the last bead.

### This one

The bead the text is about: its own fill, a second hand-drawn ring in the same color outside its outline (`--drawing-ring-width`), and three short
`ink` marks fanning out above it (`--drawing-marks-width`). By its color alone, with no ring or marks, where they would cross a neighbour or a thread; with its
ring but no marks on the stage path.

### Needle

- A `muted` body under an `ink` outline, with a line for its eye.
- Its eye is `--drawing-needle-gap` of bare thread past the last bead, never closer. The thread goes through the eye and a short tail falls back
  under the needle.
- It points the way the thread goes next, so it is the Drawing's last arrow; at a turn it angles that way.

### Sequence numbers

- **Bead numbers** stand in the middle of the bead and count the order in which the needle **first** passes through it. A bead passed again keeps its
  one number. A bead the needle doesn't go through here (rows already woven) has none and looks the same as the rest.
- **Thread loops:** a loop is one run of the needle, from its first bead to where it turns or stops. Each has 1, 2 or 3 in the thread's color,
  beside the thread where it starts, never on a bead.
- **Arrows:** one small `accent` head per loop, on the thread where the loop starts, pointing the way it goes, so it stands apart from thread and
  numbers.
- **Two threads through one bead (x-ray):** the earlier pass below, the later above, each solid at both ends and dashed between, so the bead's
  number fits between them.
- **At most 3 loops and 12 numbered beads.** A longer sequence is two Drawings. A test checks it.
- A sketch's data (`src/academy/beadSketch.ts`) lists its loops; the numbers, arrows and x-ray lines are worked out from them, never placed by hand.

### One run over the beads

A Drawing about one run of the needle: the subject is whole and on top, everything else is quieter. It replaces the x-ray in "How to weave
peyote"; another Drawing moves to it when its Article is next reworked. In a sketch's data it is `over`.

- **Its thread:** one unbroken line over bare beads, from the bead it comes out of to the needle, parted from them by a `page-ground` casing. The runs
  before it stay behind the beads, faint.
- **Beads:** base for what is there already, second for the row being woven, and the stop bead in the "this one" color in every Drawing of the
  Article, with no ring or marks.
- **Numbers** stand under the thread, below the bead's middle; one that no thread crosses keeps it in the middle. Only the run has an arrow, and it has no
  number, as there is one run to follow. Where a Drawing carries on another's count, its first number does too.
- **Longer than drawn:** the thread by the needle and at the tail's end is dashed, as it is far longer in the hand. No words explain it.
- **Back through a bead:** the second pass runs above the first, clear of the number.
- **A gap:** where a bead will go, an empty dashed `muted` outline.
- **A second needle** is longer than the band and thicker, its eye open and empty, the working thread well clear of it. It lies over the beads it goes
  through, just under the ones standing above it. A Drawing about it has no run, so no arrow.
- **Narrow enough for a phone:** where a row ends at the band's edge the needle points up or back over the band. Only the second needle's Drawing
  is wider.

### Bead sizes

`bead-sizes` (`BeadSizes.vue`) shows the Article's bead twice at one scale: from its side, a short thread through it, and from its end, a circle
with the page showing through its hole. Together they say that a Delica is a cylinder. No needle and no other bead stands beside it.

- **Sizes** come from the Bead data, never typed in. Each is a two-headed `muted` arrow with its figure in `ink` and its word (height, length,
  depth) in `muted`.
- **Name** under both: the shape, then the brand and size.

### Every size of a shape

`delica-sizes`, `round-sizes-miyuki`, `round-sizes-toho` and `cube-sizes` (`ShapeSizes.vue`, `beadForms.ts`) show every size the app offers of one maker's
shape in the same pen, at one scale in all four. Two makers are never on one picture; the maker is the Article's heading, not on the picture.

- **A row a size**, smallest first: its name, the bead from its side, and from its end with its hole. Each has its own short thread: one
  thread never joins two sizes. Arrows and figures are as in Bead sizes; the unit and the words stand once, over their columns.
- **Forms:** Round is a pill, flat where the hole is, and a circle from its end. Cube is a square with near-sharp corners and a bevel line along
  all four sides; its hole is a smaller square standing on its corner. In a small bead the hatching stands closer, to stay inside.
- **`miyuki-shapes`, `toho-shapes`** (`BeadShapes.vue`): one maker's two shapes side by side in the base color, each on its own thread with its name
  under it. On a card the names go.

### Thread length

`thread-length` (`ThreadLength.vue`) is a formula, P × W × Bw + T ≈ the thread, not a picture of what is multiplied: the example band's figure
stands under each letter, a line in the thread's color under the result. The list below it says what each letter is.

### Beads on the grid

`beads-on-grid` (`BeadsOnGrid.vue`) shows how beads lie on the Canvas: its peyote grid, a bead on its side in each cell, its hole running up and down. The
thread is what the eye follows, so everything else is quieter.

- **Thread:** one unbroken line over the beads, not in their holes, with a loose tail at either end and a `page-ground` casing.
- **Beads:** one a line, touching as on the Canvas, bare; the middle one in the "this one" color.
- **Grid:** the same pen, faint `muted`, with no line where a bead's own outline stands.

### Zip the ends

Four Drawings (`ZipDrawing.vue`, `zipFigures.ts`). The piece is the subject, so its beads are plain, each with its hole up, as in a ring
that lies on a table. The beads at the ends are the second color.

- **`zip-ring`:** the ring from a little above, open and then closed. Its far wall is darker; a few `muted` strokes are the table.
- **`peyote-zip`:** the two ends face on, two beads deep, then pulled together. The bead the thread comes out of is the "this one" color.
- **`zip-back`:** the closed piece alone and the needle at the hole of the next bead, "this one". Only where the needle goes in is drawn;
  the way on is in the words, by the beads' numbers.
- **`half-hitch`:** the short thread between two beads stands up as a faint arch, so the loop round it can be seen; then the same beads with the knot tight.
- **What goes on past the subject** (the second bead deep) is faint.
- **Thread:** in at the **middle of a bead's top, where the hole is**, down its centre, out at the middle of its bottom, then across to the next
  bead, each turn square with a small round corner. It turns clear of the bead's edge, never on it. A `page-ground` casing parts it from the beads. In the closed piece it is inside the beads:
  only its way over the top edge and its loose end show.
- **Numbers** stand beside the thread, on the side away from the gap, or in the middle of a bead with no thread on it.

### Add a clasp

Zip the ends' face-on look (`claspFigures.ts`, `claspKinds.ts`): a band's end flat, its holes up, the beads furthest in faint, the beads that stand out in the
second color. The bead the thread first comes out of is the "this one" color.

- **How a clasp closes** (`slide-kind`, `toggle-kind`, `button-kind`) has no numbers. The toggle and the button are seen from above and a little in front, open
  and then closed, so what goes through, over or under is seen; there the second bead is pale but opaque, as beads overlap.
- **How it is sewn** (`slide-first`, `slide-clasp`, `toggle-clasp`, `clasp-button`, `clasp-loop`) starts with the thread's dashed tail over the band's
  edge, down through the beads to the first one named. Where only the way out is drawn, the way back is in the words.
- **Toggle:** both ends facing in smaller beads, so a phone nearly holds it.
- **Metal** is `muted` mixed into `page-ground` under the `ink` outline. A small loop is a bare `ink` circle; a thread through it passes over
  its near half and behind its far one, or the reader can't tell which way it goes.
- **What isn't there yet** (the button's place in the bead loop) is dashed `muted`.
- **Numbers** are as in Zip the ends, and under a thread that runs across a bead.

### Pen circle

One quick loop round what to look at on a screenshot ([Academy card](../Academy/README.md), Where to look): it runs a little past its start, slightly wider
by then, and doesn't close. `drawing-bead-this`, `--drawing-circle-width`.
