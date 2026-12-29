# Handle: the one resize handle (`src/components/ui/AppHandle.vue`, and on the Canvas `src/rendering/rulerRenderer.ts`)

The hot corner that resizes the Frame, a rectangle Selection, the Mirror's Canvas Area, the converter's crop and the reference image. Those cards say where they stand.

The page draws it from the `--handle-*` values, the Canvas from `HANDLE_PX` (`src/rendering/handleSizes.ts`); a test holds the two equal.

## Look

- **At a corner,** a bracket of two arms (`--handle-arm`, `--handle-line`), its corner `radius-xs`, `--handle-offset` outside the line.
- **At an edge's middle,** a bar (`--handle-bar-length`, `--handle-bar-thickness`) just outside the line, its ends round.
- Both in the handle's color, with no fill or halo.
- **Color, the area's own:** `accent` for the Frame, `accent-2` for a crop (the converter's and the reference image's), `marker` for a Selection, `mirror` for the Mirror's Area, `ink` for the reference image.

## States

- **Hot,** under a mouse or pen, or being dragged: the corner's arms grow (`--handle-hot-arm`, `--handle-hot-line`) on a disc of its color (`--handle-hot-disc`, `--handle-hot-disc-alpha`). An edge's bar does not grow.
- **Cursor:** the diagonal resize cursors at the corners, the straight ones at the edges. On the reference image they turn with the picture.

## Sizes and input

- **Reach:** a press within `--handle-reach` of the handle's point grabs it with a mouse or pen, within `--handle-reach-touch` with a finger, a `touch-target` area. It is never more than a third of the area's shorter side on screen, so a small area keeps an inside to move.
- **Two handles in reach:** a corner beats an edge, then the nearest wins.
- **Grabbed where drawn:** the point is the line's own corner or edge middle, the mark is drawn round it inside the reach, and nothing laid over the area covers it.
- **Touch:** the Frame, a Selection and the Mirror's Area show only the four corners; the crop and the reference image keep all of theirs.

## Accessibility

- **A handle a key moves** (the crop's) is a Tab stop with the focus ring round its reach; arrows move its edge or corner.
- **One with no keys** (the reference image's) is a button out of the Tab order.
- Each is named for what it resizes and where it stands.
- **The Frame's, a Selection's and the Mirror's Area's** are drawn on the Canvas and take no focus: their keys are the Move bar's and the Selection's.
