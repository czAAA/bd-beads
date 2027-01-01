# Frame: a sheet of its own beads laid over the open Canvas (`src/domain/frame.ts`, `src/rendering/projectRenderer.ts`)

A Frame holds the Pattern: it is what Row progress, Beads needed and Export work on. What stands on its margin, its tools and its forms are the MarginSheet card; its rulers the Rulers card.

## Look

- **Line:** solid `ink` round the beads, far enough out that the current row's outline sits inside it. Nothing outside it is dimmed.
- **Opaque:** a Frame covers the Canvas under it, with its own Background. Empty positions are tonal tiles as on the Canvas (BeadBoard card, Tonal tiles).
- **Off-shape:** where a Frame has no bead position outside a Custom frame's shape, `frame-off-shape` fills it with no position marks. It is darker than every Frame background, and a Custom color as dark is darkened itself, so it always reads as a place no bead can go. Its Seams are drawn in it too. The empty half bead at the short end of a staggered row or column is the margin's color instead, as if part of the margin.
- Exports leave out the line, and leave Off-shape white.

## Behavior

### Its own layer

- **Up to four Frames** in a Project, each with its own beads, Technique, settings, Bead and Background: a peyote Frame can lie on a loom Canvas (ADR 0066).
- **No bead passes between layers on its own.** The Canvas's beads under a Frame are hidden, not changed, and show again when it moves off them. A press inside a Frame paints that Frame, one outside every Frame the Canvas, and a stroke stays on the layer it began on.
- **Making a Frame** round a drawing copies the beads into it and leaves the Canvas's own where they are.
- **Made smaller** it folds away the beads it gives up, and made larger it brings them back.
- **Remove Frame always asks** (ConfirmDialogs card); only a merge puts its beads on the Canvas.
- **Without a Frame** there is no Row progress and nothing to export as a picture or chart; the Export panel says so and offers to make one (ExportPanel card). Frames are made from the Project panel (ProjectPanel card), a Selection or the Export panel.

### The margin

- **Four bead positions on every side** are kept clear at every zoom. No Canvas bead can be placed there: Paint, Fill, Select and Paste skip it, and the pointer is `not-allowed`. Erase still works.
- **Approved 2027-01-01, not yet in the app (ticket 1558):** the top keeps one position more ([MarginSheet, Facts on their own row](../MarginSheet/README.md#facts-on-their-own-row)). Between two Frames each keeps five on every side, so no turn can make two sheets meet; Frames already closer stay until moved.
- **A refused press** shows the margin's outer edge for a second as a dashed `line-strong` outline. A press refused because its row is marked done shows only the pointer.
- **Beads already in the margin stay** when a Frame is set, moved or resized: covered, not drawn, and shown again once it moves off.
- **A Frame and its margin never meet another's.** Arrow keys stop there, a resize and Rotate Frame stop or are refused.

### A Frame in hand

Dragged by its Move bar in a Project with others, a Frame follows the pointer exactly, over them and drawn above them, nothing of theirs showing through.

- Every other Frame's sheet is tinted `danger` (`--frame-taken-fill`), stronger where the held one is over it (`--frame-taken-met-fill`): a place it cannot be left in.
- An `accent` outline (`--frame-landing-width`) then shows where it will land: the nearest place clear of every other Frame and its margin. Over a free place there is no outline, and it stays exactly where it is dropped.
- The tints and outline go at the release, or when a second finger cancels, and are never in an export or a thumbnail. With no other Frame none of this is drawn.

### Moving, turning, resizing

- A Frame moves with its beads by its Move bar, always, with rows done too. It moves by whole Canvas positions.
- **Rotate Frame** turns the Frame and its own beads a quarter clockwise about their middle; the Canvas under it is untouched. It is one Undo step, works with rows done and never changes progress.
- **Resizing** is Edit Frame's (MarginSheet card, Edit Frame: hot corners) and waits once a row is done. Its first row is always unshifted, so the top edge steps by a whole cycle of its rows.
- "Edit Frame" names the mode; "Frame" alone names the thing.

### Custom frames

A shape with a layout of its own (ADR 0077): Triangle, Warped Square, Star, Kaleidocycle, Kite and Fringe earring.

- **Its beads** are drawn at their own centres, turned to their panel's angle. Seams mark where panels meet.
- **Its size is its settings,** a Stepper each (Rounds, Part size, Rows; a Fringe earring's by its top and Fringe style), in place of Width and Height. Its estimated size is the shape's alone.
- **A resize handle steps the setting of its side.** On a Fringe earring only the dragged edge moves: left and right change Width, the top its rows (a Long diamond's Body rows), the bottom Fringe length or Loop drop. A setting no edge stands for has a stepper alone. A changed Width moves Fringe length with it where strands differ in length, so the shortest keeps its own.
- **It has no Remove row or column,** which needs plain rows.
- **A Selection** over it is a rectangle on screen that holds every bead whose centre is inside. A press on Off-shape is refused as on the margin, as is a Selection's on a Looped fringe's loops.
- **Mirror** uses the shape's own symmetry, which cannot be edited: a round shape turns about its centre by its side count, a Kite or Fringe earring reflects over its one line. The Mirror bar says so in place of the axis chips. A mirrored bead that would fall on a Seam or Off-shape is dropped.
- **Only a Fringe earring has rulers** (Rulers card).

## Accessibility

- Arrow keys move a Frame, and with Shift resize it, only while its Move bar or a handle has focus. A drag is one Undo step, announced once.
