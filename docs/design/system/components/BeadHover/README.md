# BeadHover: how the Pattern answers the pointer, and the cursors (`src/rendering/overlayRenderer.ts`, `src/components/canvas/surface/useSurfacePointer.ts`)

The preview shows what a press would do, before the press. A finger has no hover: the bead changes on contact. Painting is instant, with no animation on a bead taking its color.

## States

- **Paint:** the bead under the pointer shows faintly in the chosen color. With no color chosen, a `bead-outline` line inside the bead.
- **Fill:** the whole region the press would fill shows so, exactly what it lands: Fill reach, rows marked done and the Frame's margin left out, and a Canvas Area bounding it as it bounds the Fill. A press that would change nothing, or that Fill reach refuses, shows nothing. A Fill is not mirrored, so the preview shows no counterpart.
- **Eraser:** the bead fades to its empty position, with no outline, whatever color is chosen. An empty position shows nothing: there is nothing to erase.
- **Mirror:** each counterpart shows its own preview with a `mirror` outline, so a fade too where it holds a bead.
- A preview takes the bead's own shape, and on peyote leaves out what the next row's beads lie over.

## Cursors

- **The pointer is the active tool's drawing** from `assets/Cursors/`, with the current color in the bead of Paint and Fill; its hot spot is that bead's centre. Hand closes while it pans.
- **Select a piece** shows the system's grab to a mouse over the Piece it selected, which a drag moves.
- **Refused:** `not-allowed` over the Frame's margin, and for a moment in place of the Fill pointer after a press Fill reach refused. On touch the toast is the cue.
- **Moving the canvas:** grab while Space is held; grabbing while Space, the middle button or the right button pans. The right button pans only once it has moved, as a still right click opens the Radial toolbox.
- **A hovering Apple Pencil** gets no CSS cursor from Safari, so the app draws the tool's pointer, or the eyedropper's, at its tip. A Pencil that moves the canvas (Mouse mode) shows the open hand. It is hidden on contact, when the Pencil lifts away or leaves the drawing area, over the Frame's margin and while a Frame is being set.
