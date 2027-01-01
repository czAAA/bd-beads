# Interaction and motion

How every control answers the pointer, the finger and the keyboard, and how things move. The values are in `src/styles/design-values.css`.

## Interaction states

- **Hover** exists only with a mouse or trackpad (`@media (hover: hover)`). It is one step of fill, `--hover-fill`. A primary button goes to `accent-hover`, a field or in-box button darkens its border instead, a link underlines.
- **Pressed** is one more step, `--press-fill`, plus a slight shrink (`--press-scale`) for `--duration-instant`. On touch it is the only feedback there is, so it is never skipped.
- **Focus** shows from the keyboard only (`:focus-visible`), is never removed and never only a change of color: [the focus ring](accessibility.md#the-focus-ring).
- **Disabled** is `faint`, with no hover or press and `cursor: not-allowed`. A primary button uses `accent-disabled-bg` and `accent-disabled-fg`.
- **Selected** uses the color of its kind: `accent-strong` for the active tool and the open Project, a ring for a swatch, an `ink` fill for a segment or a toggle that is on.
- **On the Pattern:** [BeadHover](components/BeadHover/README.md).
- **Touch:** what replaces hover is in [responsive.md](responsive.md#input-not-width).

## Motion

| Token | Use |
| --- | --- |
| `--duration-instant` | Press feedback |
| `--duration-fast` | Hover and color changes, Tooltips |
| `--duration-base` | Menus, popovers, toasts, modals, the row marker |
| `--duration-slow` | Sheets arriving |
| `--ease-out` | Arriving |
| `--ease-in` | Leaving, a little faster than arriving |
| `--ease-standard` | Moving between places |

- **One thing moves at a time.** Nothing in the editor bounces, overshoots or glows.
- **Only `transform` and `opacity`** animate over the canvas, and the drawing surface never resizes during an animation (ADR 0018).
- **Little moves on the Pattern:** Row done, Pattern done, Show the thread and Rotate Frame, each started by a press. Painting, the theme switch, zoom steps and the Rulers change at once.
- **Little runs by itself:** the Homepage's slogan and tour ([Homepage](components/Homepage/README.md)) and Grid's Step info demo ([ConvertImage](components/ConvertImage/README.md)). Leaving the Homepage for the editor is the one motion between pages.
- **Toasts** leave by themselves unless hovered or focused. Errors stay until closed.
- **Reduced motion** (`prefers-reduced-motion: reduce`): nothing slides or scales, and what would play shows its end state at once. What arrives fades in `--duration-fast`. Color and opacity feedback stay.

## On the Canvas

- **Moving it** follows the pointer or the wheel directly, with no easing of its own; the device's scroll inertia is kept. Space held while dragging pans.
- **Zoom** keeps the point under the pointer still. A pinch or ⌘ or Ctrl + wheel that starts outside the canvas does nothing.
- **Setting or resizing a Frame** follows the drag in whole beads, with no animation.
- **Show this Frame** scrolls the canvas over `--duration-base` with `--ease-out`.
- **Rotate Frame** turns a copy of the Frame a quarter about its middle (`--frame-turn-duration`, `--ease-standard`), while its margin goes to its new place at once. Only a press plays it: Undo, Redo and opening a Project jump.
- **Beads that move** (a Selection turned, beads out of the margin) appear in their new place, with no travel.
- **A hold on the Canvas:** [RadialToolbox](components/RadialToolbox/README.md).

## Row progress

### Row done

- **Trigger:** the press, on the button or its key. Opening a Project, Undo, Redo and Reset progress play nothing. The view stays where it is.
- **Glint:** each bead of the finished pass is washed in `--row-glint` up to `--row-glint-peak` and back over `--row-glint-duration`, one after another in weaving order, `--row-glint-step` apart, the step shortened so the whole pass starts within `--row-glint-span`. On peyote only the beads that pass adds glint. A second Row done keeps a playing glint going; Back a row ends it.
- **Then it dims:** the pass takes the finished look ([BeadBoard](components/BeadBoard/README.md)) after `--row-dim-delay`, so the glint shows at full color.
- **Marker:** the current row's outline and its ruler pill glide to the next pass over `--duration-base`, `--ease-standard`.
- **Spark:** the fill grows with a `--spark-core` dot on its leading edge, `--spark-size` across with a `--spark-glow` halo, which flares to `--spark-flare` over `--spark-flare-duration` while its tail (`--spark-tail`) stretches. The margin's track uses the `-compact` sizes. Back a row moves it back with no flare. On Row progress's track the dot shows only as it flares, so the track has no handle to drag.

### Pattern done

`--pattern-done-delay` after the press that marks the last pass, a layer over the Frame plays once. It takes no press and is hidden from screen readers.

1. **Firework:** three bursts of rays in `--pattern-done-spark-*` with a `--pattern-done-glow` halo, the first at the Frame's centre, then one up and to the left (`--pattern-done-burst-2`) and one up and to the right (`--pattern-done-burst-3`). The rays are the same size on screen at every zoom.
2. **Shimmer:** from `--pattern-done-shimmer-delay` the finished passes come back to full color over `--pattern-done-restore`, while one band of `--pattern-done-shimmer-fill` crosses the Frame over `--pattern-done-shimmer`.
3. **Twinkle:** from `--pattern-done-stars-delay` small four-point stars light on beads across the Frame, `--pattern-done-star-step` apart, `--pattern-done-star` each.

- **Full color stays** while every pass is done, however the Project got there. Back a row dims the passes again.
- **Never** on opening a finished Project, on Undo or Redo, or in exports. Back a row, Reset progress, Undo, Remove Frame and leaving the Project stop it at once.
- **Themes:** silvers in dark, pewter greys in light so they read on its backgrounds. High contrast draws the rays, stars and spark in `ink`, with no halo and no shimmer.

### Show the thread

- **A press on the needle** runs it through the current row once at a steady speed, drawing the thread behind it: `drawing-thread` with a dark case. It never starts by itself.
- **The way it goes** is the way the row is threaded, in the Word chart's order (loom goes from the other end):
  - **Peyote:** through each new bead, then through the bead of the row before that sits between, and out at the edge. An odd count's hanging bead gets a small loop back through it. A round goes the same way, over its corners, and ends up through its first bead again. A Kite's row goes so along each wing.
  - **Brick stitch,** and an earring's rows. The first row is the ladder: up the first stack, down the second, both again, then each next stack, the one before it, and it again; where that ends under the last stack, the thread comes back up beside it. A later row, set in or not, comes out of the last stack of the row before and goes up the first stack, down the second, up the second, down the first, up the second, then down and up each next one, under that row's thread. One stack is only gone up; of two, it ends up the second. Where two beads of the row before lie under the first stack, it leaves the outer one.
  - **Loom:** once across through the row's beads, in at the right and out past the left. The pass back under the warps is not shown.
  - **Fringe:** a strand goes down through its beads, round the last and back up; a loop goes straight through.
  - **A Star** shows only what is on its face: the thread goes behind at the end of an arm and comes up again.
- **A brick stitch bead passed more than once** holds its threads close together in the middle; they part only where they turn outside it. Approved 2027-01-01, not yet in the app (ticket 1556), like the later row's way above; today passes can share a line, corners are as elsewhere, and a later row starts up its first stack, or beside one set in. Sizes are at 100% and follow the thread's scale.
  - **Lanes** are 3.75px apart, so neighbouring cases are shared, counted from the bead's middle toward the way the row goes. First row, in the order sewn: three passes at −1, 0, +1 lanes, two at −0.5, +0.5, one at 0. A later row: first stack up −0.5, down +0.5; second down 0, up −1, last up +1; each next one down −0.5, up +0.5.
  - **Turns** on one side that overlap along the row lie on two levels, 6px apart. Nearer the stack is the earlier turn in the first row, the shorter one in a later row.
  - **Corners** have a radius of 6px.
  - **Drawn pass by pass,** case then thread, each piece from the middle of one pass to the middle of the next: where two cross, the later lies on top, and no corner is cut by its own thread.
- **When it is through it stays.** From the moment the needle leaves, a round button stands in its place: **Clear the thread**. That, Escape (before it leaves an expanded Frame) or any change of the row puts the row back, mid-run too. Focus stays on the button in that place.
- **The view** goes with the needle on a row longer than it, until the person moves or zooms it.
- One Frame shows a thread at a time. The resting needle is not drawn meanwhile.
