# HandDrawn

The Academy's drawing style: a fine-liner ink sketch over flat marker color, so its pictures look drawn by a hand,
not built from boxes. Used only in the Academy, for its illustrations: beads, thread, needle, hands, steps of
weaving and finishing. The first one is the stage path of "From pattern to piece" (four Delicas on a thread; Academy card).

Approved 2026-12-17 (ticket 1391). In the app since ticket 1394: the recipe's strokes in `src/academy/handDrawn.ts`, the
Delica in `HandDrawnDelica.vue`, which every later Academy drawing reuses; the stroke widths are the `--hand-drawn-*`
values.

**Drawings** (below) were approved 2026-12-20 (ticket 1421). They change the recipe in three places: one pen for every
bead, a lavender 2.5px thread in place of an `ink` 1.3px one, and fixed bead colors. Ticket 1422 built the bead, palette,
thread, "this one" and needle (the `--drawing-*` tokens and values); ticket 1423 built the numbers, arrows and two threads
through one bead (Sequence numbers). The design canvas is
`../bd-beads-ux/academy-basics/`, kept on the owner's Mac, not in the repo.

## Where it goes and where it doesn't

- **Academy illustrations only**, and the circles on its screenshots. Never in the editor, the exports, the Homepage or a panel. The Homepage dropped its
  drawn layer (Homepage card, Decoration), and that still holds.
- **A live demo is not an illustration.** A demo inside an Academy article shows the editor's own parts, exactly as
  they look in the editor (BeadBoard, ToolPill, MarginSheet...), never sketched. The sketch is for what the app
  doesn't draw: a bead seen from the side, thread, a needle, a clasp, hands, a woven piece.
- **Decoration, never the only carrier of meaning.** Every drawing is `aria-hidden`; the words beside it (a stage
  name, a step) say what it means.

## The recipe

An inline SVG, drawn at 1:1 in CSS px, in this order, back to front:

1. **Fill.** The subject's color, flat: no gradient, no shading. It sits off-register: shifted 1.4px right and 1.2px
   down from the ink, as marker laid under a pen line.
2. **Hatching** for the shadow side, away from the light (the lower curve of a bead): 4 to 6 short parallel strokes,
   1px, about 5px apart, leaning about 20° from vertical, each a little different in place and length, in
   `color-mix(in srgb, <fill> 35%, var(--bead-seam))`.
3. **Inner lines** that describe form (a Delica's two flat end rims): `ink`, 1.1px, 85% opacity, slightly curved,
   never ruler-straight.
4. **Gloss:** one short curved stroke near the top, 1.5px, `ink` (`muted` when the subject itself is `ink`-colored).
5. **Outline:** `ink`, 1.6px, round caps and joins. Drawn through the shape's key points, each nudged by up to ±0.6px,
   and smoothed into curves (Catmull-Rom as cubic Béziers). It doesn't close: it stops about 3.5px short of where it
   began. Two or three strokes overshoot the shape at the corners by 4 to 5px, as a quick pen does.

**Connecting lines** (the stage path's thread): one wavering line in the Drawings' thread color and width (below), round caps, `vector-effect: non-scaling-stroke`,
with a gentle irregular wobble of 1 to 2px, never a ruler line. It passes behind the subjects, enters each through
its hole and leaves on the other side, and has loose tails of about 16px past the first and the last.

## Drawings

Approved 2026-12-20 (ticket 1421), in the app since tickets 1422 and 1423. A **Drawing** is a figure in an Article,
`::drawing[name]`: Delica 11/0s lying on their side, their thread and the needle (glossary, Academy). It has one look, the light one, in every theme (Always light). Delica 11/0 is the only bead.

### Always light

Owner's rule, 2026-12-27, for the whole Academy: a Drawing has **no dark version**. In light, dark and high contrast it is the same picture,
in the light theme's colors, on a **light sheet**: the class `light-sheet`, which gives its element the light tokens whatever the theme.

- **In an Article:** the sheet is light `page-ground`, as wide as the column, `radius-lg`, 16px above and below the Drawing, with
  its Enlarge sign on it. In the light theme it is the page's own color, so only the dark and high-contrast pages show its edge.
- **Enlarged:** a sheet of light `canvas` in the dialog. The dialog itself follows the theme.
- **On a card:** the picture's `board` is the light one.
- **Design a Drawing in light only.** The index's stage path is a control, not a Drawing, and follows the theme. So do pictures of the app.

### One pen

Every bead in every Drawing is the same drawing, the recipe drawn once with one fixed seed and stamped. Across a
Drawing only the color changes. Its pen ("Steady", today's pen made fixed):

- **Hatching:** exactly 4 strokes, not 4 to 6.
- **Lines:** outline nudged up to ±0.6px. Outline 1.6px, rims 1.1px, gloss 1.5px.
- **Tilt:** none, upright.
- **Spacing:** beads on a row sit 46px apart, centre to centre: the 38px bead and an 8px gap, where the thread shows.

No alternate pens by position: the owner turned them down for full uniformity. One exception: the bare bead of Beads on the grid and
of One run over the beads.

### Palette: Sea glass

The three colors, their Delica codes and their roles are the Academy card's (Bead colors: Sea glass). They are the beads'
own (the measured hex in `src/data/colorCatalogs/miyuki-delica.json`), the same in every theme: the tokens
`drawing-bead` (base), `drawing-bead-this` ("this one") and `drawing-bead-second` (second). At most one "this one" per
Drawing.

Numbers on every bead are `bead-seam`, at least 4.5:1 on each fill (6.6, 6.1 and 8.9:1 on base, "this one" and second).
The outline stays `ink`.

### Thread

- **Color and width:** lavender, 2.5px, the same for its ends into each bead, x-ray dashes and the needle's
  tail. It is never `ink` (an `ink` thread disappears into the bead outlines)
  and never a bead color. The stage path's connecting line is the same. Token `drawing-thread`, width
  `--drawing-thread-width`.
- **Contrast:** at least 4.5:1 on the page, because loop numbers are drawn in it: `#7f5ee0` on the light sheet (4.6:1 on white).
  The dark `#b9a7ee` is the stage path's and the editor's.
- **Path:** behind the beads, through each hole, wavering 1 to 2px.
- **Into each bead:** where it goes into a bead and comes out, it shows 6px in from each end, solid, over the fill.

### This one

The "this one" bead has, besides its DB235 fill:

- **Ring:** a second hand-drawn outline in its own color, 1.8px, 3.5px outside its `ink` outline. The key points are
  pushed out from the bead's centre, nudged like any outline.
- **Marks:** three short `ink` strokes, 1.5px and 6 to 7px long, fanning out above the bead (left, upright, right).
  They start about 5px above the ring's top.

### Needle

- **Look:** today's needle, 94px long: a `muted` body under a 1.6px `ink` outline, with an inner line for its eye.
- **Place:** its eye is 76px of bare thread past the last bead, never closer.
- **Threaded:** the thread goes through the eye, and a short tail falls back about 30px along the underside of the needle, ending
  about 10px below it.
- **Direction:** it points the way the last Thread loop goes, so it is the Drawing's last arrow. At a turn it angles
  that way.

### Sequence numbers

- **Bead numbers:** on the bead's fill at its centre (with the fill's offset), `type-control` at weight 600,
  `bead-seam`. They count the order in which the needle **first** passes through each bead. A bead passed again keeps
  its one number. Beads the needle doesn't go through in this Drawing (rows already woven) get no number and look the
  same as the rest.
- **Thread loops:** a Thread loop is one run of the needle, from the first bead it goes into to where it turns or
  stops. Each loop gets 1, 2, 3 in the thread's color (`type-control` at weight 600), beside the thread where it
  starts, never on a bead.
- **Arrows:** one arrowhead per loop, on the thread where the loop starts, pointing the way it goes. It is a small
  filled head about 9px long, in `accent`, so it stands apart from the thread and the numbers.
- **Two threads through one bead (x-ray):** in a bead the needle passes twice, each pass runs 6px from the hole, the
  earlier below and the later above. Between its 6px solid ends each pass is dashed (3px on, 3px off) over the fill,
  so the bead's number fits between them.
- **Crowding cap:** at most 3 loops and about 12 beads in one Drawing. A longer sequence splits into two Drawings.
- **In the app:** a sketch's data (`src/academy/beadSketch.ts`) lists its loops, each an ordered list of its beads and a
  direction; the numbers, arrowheads and x-ray lines are worked out from them. A Drawing wider than the screen scrolls
  sideways.

### One run over the beads

A Drawing about one run of the needle shows that run whole (owner's rules, 2026-12-25: the subject is whole and on top, everything else
quieter): the Drawings of "How to weave peyote". In a sketch's data it is `over`. It replaces the x-ray
there; a Drawing moves to it when its Article is next reworked.

- **Its thread:** one unbroken line over the beads, from the bead it comes out of to the needle, with the `page-ground` casing of Beads on
  the grid. The runs before it stay behind the beads, at 55% opacity.
- **Beads:** bare. Base for what is there already, second for the row being woven, and the stop bead in the "this one" color in every
  Drawing of the Article, with no ring or marks.
- **Numbers:** a bead's number stands under the thread, 12px below the bead's middle. Only the run itself has an arrowhead, and it has no
  number: there is one run to follow. Where a Drawing carries on another's count, its first number does too.
- **Longer than drawn:** the thread by the needle and at the tail's end is dashed (7px on, 6px off), as it is far longer in the hand. No
  words explain it.
- **Back through a bead:** the second pass runs 12px above the first, clear of the number.
- **A gap:** where a bead will go, a bead's outline 2px in, `muted`, `--hand-drawn-outline`, dashed 4px on, 4px off, with nothing in it.
- **A second needle:** 374px and 1.7 times as thick, its eye open and empty, the working thread well clear of it, lying over the beads it goes through. Its upper edge runs just under the beads standing above it, and it sticks out one bead past the band, so this Drawing is 406px wide. Those beads have their number in their middle; the numbers under it stand 17px below the bead's middle. A Drawing about it has no run, so no arrowhead.
- **Needle:** where a row ends at the band's edge it points up or back over the band, so the Drawing is at most 354px wide and fits a phone.

### Bead sizes

`::drawing[bead-sizes]` (`src/academy/BeadSizes.vue`) shows the Article's bead twice, at one scale (owner, 2026-12-25):

- **From its side:** the bead in the "this one" color with no ring or marks, a short thread through it, its height beside it and its length under it.
- **From its end:** a circle of the same height, the hole open to the page in its middle, its depth under it. It says that a Delica is a cylinder.
- **Sizes:** from the Bead data (`src/domain/beads.ts`), never typed in. Each is a two-headed `muted` arrow, `--hand-drawn-inner`; the figure in
  `type-meta`, `ink`, and its word (height, length, depth) under it in `type-meta-small`, `muted`.
- **Name:** centred under both, the shape in `type-control`, the brand and size in `type-meta-small`, `muted`.

No needle and no other bead stands beside it.

### Every size of a shape

Signed off 2026-12-28 (ticket 1528). `::drawing[delica-sizes]`, `round-sizes-miyuki`, `round-sizes-toho` and
`cube-sizes` (`src/academy/ShapeSizes.vue`, `beadForms.ts`): every size the app has of one maker's shape, in the same pen, at one
scale in all four (22px to 1 mm). Two makers are never on one picture. Every other Drawing keeps Delica 11/0.

- **Rows:** one a size, smallest first, under each other: its name at the left (the shape in `type-meta-small`, `muted`, over the size in
  `type-control`), the bead from its side, and beside it from its end with its hole, in the "this one" color with no ring or marks. Each
  side view has its own short thread, 9px past either end; no thread joins two beads.
- **Sizes:** each a two-headed `muted` arrow as in Bead sizes: the length under the side view, the height at its right, the depth under the
  end view. The figure is in `type-meta`, `ink`, from the Bead data, never typed in; "~" before a length no maker or shop gives.
- **Headings:** the unit, length, height and depth stand once, over their columns, in `type-meta-small`, `muted`. A column is as wide as its
  widest bead or its word, whichever is more. The maker is the Article's heading, not on the picture.
- **Round:** a pill, flat where the hole is, rounded at the top and bottom, with two short rims; from its end a circle.
- **Cube:** a square with near-sharp corners and a bevel line along all four sides; from its end its hole is a smaller square
  standing on its corner.
- **Small beads:** the hatching's four strokes stand closer, so they stay inside.
- **`::drawing[miyuki-shapes]`, `toho-shapes`** (`src/academy/BeadShapes.vue`): one maker's two shapes side by side (Delica and Round
  11/0; Cube and Round 11/0), base color, each on its own short thread, each name under it in `type-control`, `ink`. On a card the names go.

### Thread length

`::drawing[thread-length]` (`src/academy/ThreadLength.vue`) is a formula, not a picture of what is multiplied (owner, 2026-12-25):
P × W × Bw + T ≈ the thread (passes, width, bead width, tails). Letters and result in `type-serif-heading`, `ink`; signs in `type-title` and the example's figure under each letter
in `type-control`, both `muted`; one line in the thread's color under the result. The list below it says what each letter is.
The example is the Article's own band, 6 beads by 12 lines.

### Beads on the grid

`::drawing[beads-on-grid]` (`src/academy/BeadsOnGrid.vue`) shows how beads lie on the Canvas: its peyote grid, five lines of five cells,
every other line half a cell on. A cell is the bead's box turned a quarter (52 × 44px), as a bead lies on its side there, its hole
running up and down. Approved 2026-12-25: the thread is what the eye follows, so everything else is quieter.

- **Thread:** one unbroken line over the beads, not in their holes, straight down each bead and across to the next, with a loose tail at
  either end. A casing in `page-ground` (the Academy page behind it), 1.5px either side, parts it from the beads.
- **Beads:** one a line, touching as on the Canvas, the middle one in the "this one" color with no ring or marks, the others base. They are
  bare: fill and outline only, with no hatching, rims, gloss or overshoots.
- **Grid:** the same pen in `muted` at 55% opacity, `--hand-drawn-inner`; no line where a bead's own outline stands.

### Zip the ends

Four Drawings in one component (`src/academy/ZipDrawing.vue`, their shapes in `src/academy/zipFigures.ts`), signed off
2026-12-27. The piece is the subject, so its beads are plain, not the Delica pen: fill and outline, 1.6 to 1.3 like a Delica 11/0,
each standing with its hole up, as in a ring that lies on a table. The end rows are the second color.

- **`zip-ring`, open and closed:** the ring seen from a little above, its two ends facing the reader, then closed. Each bead shows
  its end and its hole; the far wall is 72% of its color over `bead-seam`; a few `muted` strokes at the right are the table.
- **`peyote-zip`, face on:** the two ends flat, two beads deep, the second bead at 40% opacity, then pulled together. The bead the
  thread comes out of is the "this one" color, with no ring or marks.
- **`zip-back`, face on:** the closed piece alone, the thread out of 7 in a loop to the needle, its point at the hole of 8, the
  "this one" bead. Only where the needle goes in is drawn: the way on from there is in the words, by the beads' numbers, which
  stand in the middle, as no thread is on them.
- **`half-hitch`, face on:** a few beads along the piece's edge. The short thread between two of them stands up as an arch at
  40% opacity, so the loop round it can be seen; the thread out of 1, the "this one" bead, goes behind it, back before it and behind itself to the
  needle. Then the same beads, the knot tight, a dot in the thread's color, and the thread into 2.
- **Thread:** in at the **middle of a bead's top, where the hole is**, straight down its centre, out at the middle of its bottom,
  then across to the next bead's top, each turn square with a 7px corner. It turns 4px above a bead and 5px below it, so it lies
  beside the bead's edge, not on it. A `page-ground` casing parts it from the beads: all along on the ring, only inside the beads
  face on. In the closed piece it is inside the beads: only its way over the top edge and its loose end show.
- **Numbers:** beside the thread, 13px from the bead's middle, on the side away from the gap.

### Add a clasp

Drawings in the look of Zip the ends' face-on ones (`src/academy/claspFigures.ts`, drawn by `ZipDrawing.vue`): a band's end
lies flat, its holes up, three beads deep, the third at 40% opacity, the beads that stand out in the second color. The bead the
thread first comes out of is the "this one" color.

- **`slide-kind`:** a slide clasp closed between the two ends of a wide band, lying flat, three beads deep. No numbers.
- **`toggle-kind`, `button-kind`** (`src/academy/claspKinds.ts`): how the clasp closes: open, an arrow, closed, with no numbers. Seen from
  above and a little in front (42°), beads as tubes with their holes, two deep, the second paled but opaque, so what goes through,
  over or under is seen.
- **The start:** the thread's tail is dashed over the band's edge, and goes down through the beads to the first one named.
- **`slide-first`:** the start, and the needle up through the first loop, one thread; two beads deep.
- **`slide-clasp`:** half the clasp beside the end, with the start. The loops at 1 and 3 are sewn, and the needle goes up through the one at 5.
- **`toggle-clasp`:** both ends of the band, facing, two beads deep at 34px a bead, so a phone nearly holds it: the ring sewn to the middle
  bead of one, the "this one" bead, and the bar on the other's stem of three beads.
- **`clasp-button`:** the button from its side, on the same stem. Only the way out is drawn; the way back is in the words.
- **`clasp-loop`:** the bead loop at the other end, the button's place in it a dashed `muted` circle.
- **Metal:** `muted` at 38% over `page-ground` under the `ink` outline. A small loop is a bare `ink` circle, and a thread through it passes
  over its near half and behind its far one.
- **Numbers:** beside a thread down a bead, 14px under one across it (10px on the toggle's smaller beads), in the middle of a bead with no thread drawn on it.

### Pen circle

One quick loop round what to look at on a screenshot (Academy card, Where to look), `penCircle` in `src/academy/handDrawn.ts`: it runs
8% past its start, a little wider by then, and doesn't close.

## Rules

- Colors: role tokens only (`ink`, `muted`, `bead-seam`, the Drawings' bead roles), and
  `color-mix()` of them. A Drawing takes their light values in every theme (Always light);
  on the stage path `ink` flips with the theme. The exception is a Drawing's bead and thread colors (Drawings), which are their own tokens.
- No motion, no glow, no drop shadow, no gradient fill. A drawing never animates.
- Proportions are true to the real thing: a Delica 11/0 seen from the side is a short cylinder a little taller
  than it is long (about 1.6 × 1.3 mm; drawn 38 × 46px in a 44 × 52px box with room for the pen), flat ends, soft
  corners.
- Strokes stay at these widths whatever the drawing's size: draw larger subjects with more points, not thicker lines.
