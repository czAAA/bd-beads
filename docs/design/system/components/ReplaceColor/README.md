# ReplaceColor

The one **Replace color** menu (glossary): it gives beads of one color another color. It is a low strip along the bottom of the screen, so the beads that change stay in sight. Signed off by the owner on 2026-12-24 (design ticket 1469: the strip, a dim with an outline, the Swap icon), drawn on an iPad in landscape, dark, English. All of it is in the app: the strip, Edit palette and Colors used (ticket 1470), Beads needed and the Selection bar (ticket 1471), the Radial toolbox (ticket 1472), the dim, the outline and the preview (ticket 1473). Edit palette's opener changes with design ticket 1479 (approved 2026-12-25, not yet in the app: ticket 1480). Sizes are this design system's px (1/16 rem in the app) unless a rem is given.

One component with one action behind it. Every place that opens it is one more trigger of that action, with no code path of its own; only the scope differs.

## Where it opens from, and its scope

| Opened from | Card | Beads that change | The old color in the Palette | Ticket |
|---|---|---|---|---|
| Edit palette, the Replace icon on the chosen color's line | PaletteSwatches | every bead of the color in the Project | leaves | 1480, approved 2026-12-25, not yet in the app (until then, a swatch with Replace chosen) |
| Project panel, Colors used | ProjectPanel | the same | leaves | 1470, in the app |
| A Frame's Beads needed | BeadsNeeded | that color in that Frame | stays | 1471, in the app |
| The Selection bar | ContextBar | every selected bead, or one of the Selection's colors | stays | 1471, in the app |
| The Radial toolbox, on a bead | RadialToolbox | every bead of the color in the Project | leaves | 1472, in the app |

"In the Project" is the Canvas and every Frame, Folded beads and rows marked done included; Row progress stays as it is; Shelf Motifs are not touched.

- Edit palette's popover and the ring close as the strip opens. Colors used, the ··· Frame popover and the expanded sheet's rail **stay open** over the strip and end above it; a press in them is no Outside press. On a phone the Frame tools sheet covers the beads, so it closes as the strip opens.
- A change of the Selection (another one, none, a move) closes the strip opened from its bar, as Close does.
- **An Outside press** closes the strip and does nothing else, as with every overlay (ADR 0061). Moving and zooming the Canvas (wheel, pinch, the Canvas strip's zoom buttons) keeps it open, so the beads can be looked at closely.
- The control that opened it shows it: the Selection bar's button pressed, a Beads needed or Colors used row lit (`aria-expanded`). A press on that control again closes the strip.

## The strip (tickets 1470 and 1471, in the app)

- **Look:** the colour popover's: `overlay-fill`, 1px `overlay-line`, `radius-xl`, `elevation-3`, `z-popover`. High contrast follows the popover.
- **Place:** fixed along the bottom, the Canvas's full width, `space-8` from the left, right and bottom. It opens in the same place from every entry.
- **The Tool pill:** docked along the bottom, the pill is hidden while the strip is open and comes back when it closes; the strip takes its row. A pill that stands elsewhere (another edge, or beside the expanded sheet) stays. The strip lies over whatever else is along the bottom, the expanded sheet's Row progress included.
- **One row,** padding `space-10` `space-14`, `space-12` between parts, left to right:
  1. **Heading:** the old color's swatch (the colour popover's head swatch, 20), then two lines: **Replace {name}** in `control` `ink` over the bead count ("248 beads") in `meta-small` `muted`. `{name}` is the color's code ("Replace DB200"), or its hex where it has none. With several of a Selection's colors and All chosen: **Replace {count} colors**, no swatch.
  2. **The Selection's colors** (ticket 1471; only from the Selection bar, and only with two or more): **All** (a small in-box button, chosen at first), then one square swatch per color (2.316rem), most used first, `space-6` apart, together at most 40% of the strip (`--replace-choice-most`), then scrolling sideways as the row below. One choice (`radiogroup` "Colors to replace"): All wears the button's selected look, a chosen swatch a 2px `panel` gap inside a 2px `ink` ring, never the accent ring the row below uses. Choosing a color narrows the menu to it: the heading, the count and the dim follow. **Each color keeps its own replacement** while the strip is open: red made blue stays blue when yellow is chosen next and made green. A press with All chosen sets every one of them. The old color of the choice puts back that choice's beads alone; with All chosen there is no single old color, and Undo in the toast puts all back.
  3. A rule: 1px `panel-rule`, 24 tall.
  4. **The color row:** the Palette's colors in one line, its sections in the Palette's order with a rule between two, without section labels or Swatch letters. Swatches are 2.316rem, `space-6` apart, each one's hit area reaching half the gap, so at least 44px on touch, where a swatch is `touch-target` less the gap. It takes the room left and **scrolls sideways**, with no scrollbar and its two ends faded (`space-6` at the left, `space-24` at the right). A swatch's Tooltip is its name ("B · DB200 Opaque White").
  5. **Search more** (small in-box button, `plus` 15, `aria-expanded`).
  6. **Close** (the `close` icon button).
- **Current color:** the swatch the beads wear now carries the Palette's selected ring and is `aria-pressed`. Before a press that is the old color.
- **The undo mark:** once another color has been pressed, the old color's swatch wears the `undo` glyph in the swatch mark color, centred. Its Tooltip says **Puts the beads back**.

### A press

- It applies at once and the **strip stays open**. Another press recolors the same beads again, those the menu opened with, so trying a color the design already has doesn't merge the two for good. The last press wins; the old color puts its beads back.
- A color the Palette lacks joins it last in its catalog's section, and in the row, only when it is pressed. A color the Palette holds keeps its letter and place; the two become one.
- A color no bead uses can be replaced from Edit palette: only the swatch changes.
- **Closing** (Close, Escape, the opener again, an Outside press) keeps the result: one Undo step, only the final color added, no question. A press on the old color last leaves no step.
- **The toast,** on closing with a change: **{count} beads replaced** with **Undo** (the app's toast, Message card). With no bead changed there is no toast.

### Search more

The strip **grows upward** over a 1px `panel-rule`, padding `space-12` `space-14`, and Search more turns it off again:

- first line: the **Bead colors | Custom color** SegmentedControl (17rem) beside the **Bead chooser** (Brand, Type, Size), as in Add another color (PaletteSwatches card);
- under it, full width: the Bead colors list in its narrow form (search with its Filters button, the count line), its rows **four a row** (fewer where one would be under 15rem, `--replace-row-min`), at most 13rem tall and scrolling, without the "Wrong or missing color?" row.

The Custom color tab holds the wheel, slider and hex field, as Add another color's. A press on a row or a wheel color applies it, like a swatch.

## The dim and the outline (ticket 1473, in the app)

While the strip is open and before a press, **every bead that would not change dims**, clearly more than a row marked done:

- **The dim:** the bead (its body and rim) is drawn at **22%** over the Canvas's background, its hue kept (`--replace-dim-opacity: 0.22`). A row marked done is 50%. The same color outside the scope dims too (a Frame's scope leaves the Canvas's beads of that color dimmed). With no dimmed bead there is nothing to tell apart, and the outline still shows.
- **The current row's line** is drawn at 30% meanwhile (`--replace-dim-row-mark: 0.3`).
- **The outline:** the beads that change are traced **along their own edges**: **2px `bead-outline` just inside the edge, then 1px `canvas` directly inside that** (`--replace-outline-width: 2px`, `--replace-outline-case: 1px`), so one of the two reads on a bead of any color. One closed loop round each joined group and one round each hole in it; beads that only touch at a corner are two groups. A color dark enough to be lost in the dim (DB10) is told apart by the line.
- **After a press** the dim and the outline go and every bead is back at full color, to judge the result. Pressing the old color brings them back.
- **Motion:** the change fades over 200ms with `ease-out`; reduced motion jumps. Nothing else moves.
- Exports and thumbnails made while the strip is open show neither the dim, the outline nor a preview.

- **Zoomed out,** the two lines thin with the beads: together never more than a quarter of a bead's short side.
- Before a press the color shown under the pointer changes at once; only the dim and the outline fade. After one they come back with the color pointed at, so all of it fades together.
- **On a Custom frame** each bead is outlined on its own: its beads lie at their panels' angles and share no edges to join along.

The values are in `design-values.css`; the renderer holds its own copy (`src/rendering/replaceDim.ts`), which a test keeps equal.

## Preview (ticket 1473, in the app)

- A mouse or a pen held over a swatch or a Bead colors row, or the keyboard's focus on it, **shows that color on the beads that would change**, the rest dimmed, also after a press. Leaving restores what was there.
- Nothing is edited: no Undo step, no save, and Beads needed and Colors used don't change until a press.
- **Touch** has no hover: a tap applies, another tap swaps.
- Pointing at a Beads needed or Colors used row, with the strip closed, traces that row's beads with the same outline, without the dim.

## Keyboard and screen readers (ticket 1470, in the app)

- The strip is a `dialog` named by its heading; the color row is a `group` "Palette colors", each swatch a button named by its color, the worn one `aria-pressed`.
- Escape closes it, keeping the result, and focus returns to the control that opened it.
- The toast is a live region, so the count is announced.

## Copy

`copy/colors.md` (the menu), `copy/panels.md` (Colors used and the column headings), `copy/tools.md` (the ring and the Selection bar). Never "recolor", "swap color" or "change color"; Replace Bead is another action.

On a phone it is not designed; it only has to keep working there: under 640px the color row takes a line of its own under the heading. Light and high contrast follow the same rules by their tokens.

Hand-written from the ticket 1469 sign-off; not drawn in the preview.
