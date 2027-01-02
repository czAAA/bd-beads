# BeadBoard: how beads, empty positions, pieces and the current row are drawn (`src/rendering/projectRenderer.ts`, `overlayRenderer.ts`)

A Pattern is beads on an open canvas you can draw on anywhere. There is no board: the canvas has no edge and no size, and it is moved, never resized.

The numbers behind this card are named constants in `src/rendering/`: `beadLook.ts` (bodies, rims, satin light), `tonalTiles.ts`, `rowOutline.ts`, `rowLabels.ts`, `raisedShadow.ts`, `needle.ts`, `threadRun.ts`. Tune them there. Row sizes are for 100% zoom and follow it.

## Canvas look

Light and dark on screen draw what follows. **High contrast, the draft look and the PDF overview** keep a plain bead: flat color, a 1px gap, a faint `bead-rim` just inside its edge (white on a near-black bead, where a dark tint vanishes), a pill for a round bead, and for an empty position an outline in `position-mark` on the open canvas, a full `bead-empty` bead in a Frame.

### Tonal tiles

- **An empty position is a filled tile, never a line,** on the Canvas and inside a Frame alike: the body of the bead that will lie there, flat, with no rim and no light. The rows shift by half a bead as the Technique's beads do.
- **One rule colors it on every Background,** a Custom color too: that layer's own Background moved one fixed step of lightness toward ink, hue kept. That one step sets how loud the grid is, so every Background has an equally quiet one.
- **The calm gap:** the gap between tiles is the Background moved part of the way to the tile, one color everywhere. It never reaches the tile's color, so the grid always shows, and it doesn't depend on the work or a setting.
- The keep-out margin has no tiles. A Frame's box is filled with its own gap color first, so the Canvas's tiles never show between the Frame's.
- A reference image lies over the tiles and never changes them. Tiles are never saved and never exported: exports use the light values on `print-board`, whatever the theme.
- The empty canvas laid under a moving picture and the Homepage's ground are the same tiles.

### Beads

- **A bead's shape** comes from its Bead and Technique. The body is one flat color.
- **Rim, on a light Background:** the bead's cell is filled to its edge in the bead's own color, darker (lighter where a darker one would not part from it), so the canvas never shows between two beads.
- **Seam, on a dark Background:** the cell is filled in the one `bead-seam`, the same for every color. Rims that change with the bead made a black and white check in peyote look tilted. Only a bead too close to the seam's own color takes its own lighter rim. The check is a contrast, never a list of colors.
- **Satin light:** one soft light in the body's middle, gone before any edge, fainter on a dark bead.
- **The rule any finish keeps: no light or dark line beside a bead's edge, and light only in the middle.** A line beside an edge repeats at the bead's pitch and reads as a second grid. Open weave has the one exception.
- Rim and light are made from the color the bead is drawn in at that moment, dimmed ones included.

### Open weave

- **A round bead is one whose corner is a half circle,** read from its shape, never its name. It is its body and satin light alone, with no rim: it fills its cell with no gap, its corners rounded, so what lies under it shows only as a small star between four beads.
- **Why:** a rim fills the whole cell, which on a round bead is the whole star, and it was far louder than the grid beside it.
- **Accepted price:** the stars make a faint dotted grid, and two touching beads of one color are parted only by corners and light.
- **The exception:** in the light look a round bead as light as the ground keeps a thin edge in its rim color, else a run of white beads is one white slab.
- The Cover page and the PNG draw beads the same way. Whatever is laid round or over a bead (outline, shadow, glint, preview) follows the body drawn.

### Pieces

Beads that touch by a side or a corner are one piece. A piece on the Canvas has a 1px `line-strong` rectangle and rulers of its own while Rulers are on (Rulers card). Every piece lies flat: nothing is drawn under or round it.

## Row progress on the beads

- **Finished rows** keep their own color, faded halfway into the background, never grey. Hovering one with a mouse or a Pencil shows them all at full color, and a press on one toggles that until the next press: a view setting, not saved and not an Undo step. Once every row is done they stay at full color.
- **The done area** lies on one soft shadow, cast from its outline and drawn only outside it, never in the gaps between done beads. A Custom frame's beads cast it one by one.
- **The current row** is raised: each bead 1px larger on every side, empty positions too, in its own color, on one crisp shadow filled once for the row, which falls down the screen however the Project is turned. Its Letters keep their size. On peyote's later lines only the half that pass adds is raised.
- High contrast has no shadow. Hidden row marks take away everything here, the fade too. No export draws any of it.
- **Order, from below:** glint, shadow, raised beads, Selection, hover preview, outlines, numbers.

## Current row marks

Lines are `marker` with a case color (`markerCase` in the renderer's theme: near-black in dark, white in light and high contrast), so one of the two reads on every bead. Thread is always `drawing-thread`, so `marker` never means thread.

- **Color group:** beads of one color picked up one after another (Row order). Color counts and Bead order go by it. Empty positions picked up in a row form their own group. A join has none.
- **The outline** is one double rim round touching beads of the row, of any color; a lone bead has its own. Px at 100% zoom, following the zoom only near it, thinner on small beads.
- **Rim lines,** outward from the raised bead's edge: `marker` 4.1 to 2.8, case 2.9 to 1.2, `marker` 1.3 to 0. They overlap, counted from 1px (at 100%) outside the cell. Beads standing apart are drawn unraised.
- **Gaps:** inside the rim, all but beads is the case color. Each shows 1px inside its unmoved cell: 2px to the next bead and the rim. A color change has no mark.
- **Corners follow the bead's shape.** The shown bead keeps its own, at least 1.2px. A rim line's outward corner is that plus its distance from the shown bead times a share: the bead's corner over 30% of its short side, at most 1 (0 on a cube, 1 on a round bead, about a third on a Delica). An inward corner is 6px less the line's distance from the raised edge, at least 0 and at most that line's outward one.
- **A bead under 1.5:1 against the case color** (black in dark, white in light) has a 1px line just inside its edge: its own color darkened, or lightened where black can't get there, to 1.5:1.
- **Brick stitch with a Drop of 2 or more** has the same rim and gaps and no color groups. Nothing is drawn on the beads to group a stitch.
- **Small beads:** only the rim: no gaps or counts. The needle stays.
- **Color counts** (a switch, on by default): the first bead of each group carries how many of that color follow in pick-up order, across stitches and across what the Word chart brackets. A single bead and an empty position never have one. With Letters on, count and Letter are one label ("3A") and the group's other beads show none.
- **Bead order** (a switch, off by default): every bead of the row has its number in pick-up order; empty positions have none and take none. Letters give way on that row. With Color counts on too, each count moves to a **tab** on the row's outer edge, a swatch in the bead's color, inside a round where the needle takes the place. Under the size a number needs, the row is as with Bead order off.
- Both are the Frame's settings, saved with the Project, and are off and disabled while row marks are hidden.
- Counts, numbers and tabs give way to the bead under the pointer, which shows what a press would make it, and to Replace color, whose dimmed row shows Letters.
- **A Star's face bead** can start two groups: it carries the other's count, and says the first of its two order numbers, so a round's numbers skip the beads on the back.
- **The needle** stands outside the row at its first painted bead, pointing the way the row goes. On loom it starts at the right, against the Word chart, as do counts and order. It covers no bead of the row, but lies over empty positions the row starts with. It scales with the margin sheet and is smaller on a Frame lying sideways. None once every row is done or on a bare sheet; the Homepage's cuff has no needle, counts or order.
- **On an iPad's expanded Frame** (approved 2027-01-02 (ticket 1561), not yet in the app: ticket 1563) the needle's scale is the bead's pitch on screen over 28px, from 0.53 to 1. Its room, on both sides, is the fitted bead's at that scale, so nothing steps sideways. Its press area stays.
- **Show the thread:** a press on the needle runs a thread through the row; its way, speed and end are in [Row progress](../../interaction-and-motion.md). It lies over the outline and numbers. **Clear the thread** takes the needle's place and stays inside the view where the needle runs past its edge. A Selection's or the Frame's own handles win the press there.

## Zoomed out and moving

- **Draft look:** where a bead is only a few device pixels across, each layer is one flat pixel a bead, with no gap, rim, rounding or Letter: at that size they showed only as streaks. The half-bead shift stays. The current row there has a ring on each bead, `marker` with a case line inside, in place of the outline, and no shadow. Exports always draw full beads.
- **A pan or pinch of a big pattern** moves the drawn picture and redraws it sharp once the gesture settles. It never shows a bare patch: the empty canvas lies under the picture, and beads the picture reaches are drawn mid-gesture in the draft look, as often as keeps the pan smooth. Reduced motion changes none of this.

## Sizes and input

The needle's button is as large as the needle with a mouse, so the beads beside it stay in reach, and `touch-target` on touch. Nothing of its own is drawn at rest: hover rings it in `muted`, focus in `focus-ring`.

## Accessibility

- After Row done and Back a row a screen reader hears, once, the counter, where the row starts (not for a round), and with Color counts on the row's runs, empty ones included.
- The rest is in [accessibility.md](../../accessibility.md), Beads and the keyboard.
