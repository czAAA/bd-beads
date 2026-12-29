# Cursors

The Tool pointers: the canvas pointer for each tool, so the pointer itself says which tool is in use. Seven single files, 24 × 24 on the icon grid, drawn from the tool's own icon but lighter, because a cursor sits over the painting and must not compete with it:

- **Ink** `ink` at 1.4 (the icons' 1.75 is too heavy at pointer size), round caps and joins.
- **Halo** white at 90%, 1.6 wider than the ink (0.8 each side), so the cursor reads over any bead color and on the dark canvas.
- **Body** white at 55%, a frosted fill, so the beads under it still show faintly.
- **Color bead** (Paint and Fill): a bead with 22% corners, 6 units square, filled with the current color and **no border**; only a thin halo (1.5, white at 90%) keeps it apart from a bead of the same color under it. In the file it is the `rect.bead` with `fill="currentColor"`: the app writes the color in, and leaves the bead out when no color is chosen.
- A cursor image can't read CSS custom properties, so the ink and white are fixed in the files, as with the eyedropper cursor. The same files serve every theme.

| File | Tool | Drawing | Hot spot (x, y) |
|---|---|---|---|
| `paint.svg` | Paint | the `paint` pencil at 72%, its tip touching the color bead | 5, 19 (the bead's centre) |
| `erase.svg` | Erase | the `erase` eraser without its floor line | 6, 17 (the middle of its working edge) |
| `hand.svg` | Hand | the `hand` icon, open | 11, 12 |
| `hand-grabbing.svg` | Hand, while dragging | the same hand with the fingers curled | 11, 12 |
| `select.svg` | Select | the system's arrow, white with an ink outline (1.2) | 4, 3 (the tip) |
| `fill.svg` | Fill | the `fill` bucket and its handle at 78% without its drop; the color bead is the drop | 18, 18 (the bead's centre) |
| `piece.svg` | Select a piece | the `piece` polygon of beads at 2 and 2.8, with a bead in the middle | 12, 12 (the middle bead) |

The system cursor each falls back to is in `src/components/canvas/toolCursors.ts`.

**A hovering Pencil:** Safari draws no CSS cursor for an Apple Pencil, so the app draws the same file itself, its hot spot a little up and left of the tip, which would hide it. It follows the CSS cursor's rule for which tool shows, the eyedropper's included; in Mouse mode, where the Pencil moves the canvas, it is `hand.svg`. It is hidden while the Pencil touches the screen, when it lifts away or is cancelled, off the board, and over the Frame's margin. Only an iPad and Pencil that send hover show it.

Don't thicken the ink or the halo, add a border to the color bead, use a drop shadow (it darkens the bead the cursor points at), or scale a cursor past 24px except for the device's pixel ratio.
