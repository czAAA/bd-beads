# ReplaceColor: a strip along the bottom of the screen that gives beads of one color another (`src/components/palette/ReplaceColorStrip.vue`, `src/composables/palette/useReplaceColorFlow.ts`; the dim is `src/rendering/replaceDim.ts`)

It is low so the beads that change stay in sight. Every place that opens it is one more trigger of one action, with no code of its own; only the scope differs. Replacing the Bead is another action.

## Where it opens from

| Opened from | Beads that change | The old color in the Palette |
|---|---|---|
| Edit Palette (PaletteSwatches card) | every bead of the color in the Project | leaves |
| Colors used (ProjectPanel card) | the same | leaves |
| The Radial toolbox, on a bead | the same | leaves |
| A Frame's Beads needed | that color in that Frame | stays |
| The Selection bar | the Selection's beads, all or one color of them | stays |

- **"In the Project"** is the Canvas and every Frame, Folded beads and rows marked done included. Row progress stays, and Shelf Motifs are not touched.
- **What opened it shows it,** and pressed again closes it.
- **Edit Palette's popover and the ring close** as it opens. Colors used, the ··· popover and the expanded sheet stay open and end above it, and a press in them doesn't close it. On a phone the Frame tools sheet closes, as it covers the beads.

## The strip

- **Look:** the color popover's (`overlay-fill`, `overlay-line`, `radius-xl`, `elevation-3`, `z-popover`); in high contrast a `line-strong` edge and no shadow.
- **Place:** along the bottom, the Canvas's full width, `space-8` in. The same from every entry. It lies over what is there. A Tool pill docked along the bottom gives it its row and comes back after; one anywhere else stays.
- **One row, left to right:** the heading (the old color, its name, how many beads), the Selection's colors, a rule, the color row, Search more, Close.
- **The Selection's colors,** where it holds two or more: All, chosen first, then each color, most used first, at most `--replace-choice-most` of the width before they scroll. Choosing one narrows the heading, the count and the dim to it, and **each keeps its own replacement** while the strip is open. With All, a press sets every one. Their ring is `ink`, never the accent ring of the row beside them.
- **The color row:** the Palette's colors on one line (`--replace-swatch`), a rule between sections, no letters. It scrolls sideways, a mouse wheel included, its ends faded.
- **The color the beads wear now** has the Palette's selected ring.
- **The way back:** after a press the old color's swatch carries the `undo` glyph. With All chosen there is no one old color, so the toast's Undo is the way back.

### A press

- **It applies at once and the strip stays open.** Each press starts again from the beads the strip opened with, so trying a color the design already has does not merge the two for good. The last press wins; the old color puts its beads back.
- **A color the Palette lacks** joins it only when pressed, last in its section. One it holds keeps its letter and place.
- **A color no bead uses** can be replaced from Edit Palette: only its swatch changes.
- **When the color leaves the Palette** and it was the paint color, its replacement becomes the paint color.

### Search more

It grows the strip upward: Bead colors or Custom color, as in Add another color (PaletteSwatches card), with the Bead chooser. The list is in its narrow form, its rows side by side (`--replace-row-min`, `--replace-list-height`), with no link to report a color. A row or a wheel color applies like a swatch.

### Closing

- **Close, Escape and a press outside** keep the result: one Undo step, only the last color added, no question. The press outside does nothing else. Moving and zooming the Canvas keeps it open, so the beads can be looked at closely.
- **The toast** then counts the beads and offers Undo. With nothing changed there is no toast and no step.
- **A change of the Selection** closes the strip opened from its bar.
- **Another edit, or the Project turning read-only here,** closes it without the toast, whose Undo would take back the other edit.

## The dim and the outline

- **Before a press** every bead that would not change dims (`--replace-dim-opacity`), clearly more than a row marked done, its hue kept. The same color outside the scope dims too.
- **The beads that would change** are traced along their own edges, `bead-outline` inside the edge and `canvas` inside that (`--replace-outline-width`, `--replace-outline-case`), so one of the two reads on any color, and a color dark enough to be lost in the dim is told apart. One loop round each joined group and each hole; beads that meet at a corner are apart. On a Custom frame each bead has its own, as they share no edges. Zoomed out, the lines thin with the beads.
- **The current row's line** fades (`--replace-dim-row-mark`), and Color counts and Bead order give way to Letters.
- **After a press** both go, to judge the result; the old color brings them back.
- **Motion:** they fade over `duration-base`; reduced motion jumps. The color itself changes at once.
- **Exports and thumbnails** made meanwhile show none of it.
- The renderer holds its own copy of the values, which a test keeps equal.

## Preview

- **A mouse or pen over a color, or focus on it,** shows it on the beads that would change, the rest dimmed, after a press too. Nothing is edited: no Undo step, no save, no count changes. Touch has no hover: a tap applies, another swaps.
- **Pointing at a row** of Beads needed or Colors used, with the strip closed, traces its beads with the outline, without the dim.

## Sizes and input

- Each swatch's hit area reaches half the gap round it, so it is a whole `touch-target` on touch.
- On a phone it only has to keep working: the color row takes a line of its own.

## Accessibility

- A `dialog` named by its heading. Focus goes to the chosen Selection color or the worn swatch, and back to the opener on closing.
- The Selection's colors are a `radiogroup`; the color row is a `group` of buttons, the worn one `aria-pressed`. Each is one Tab stop.
- The toast is a live region, so the count is announced.
