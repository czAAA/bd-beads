# MarginSheet: a Frame's margin as a sheet of drafting paper, with its tools and Row progress on it (`src/components/canvas/MarginSheet.vue`, drawn by `src/rendering/marginBand.ts`)

Who the Frame is and its tools stand in the top band, what weaving reads and Row progress along the foot, its rulers at the left and top. Every Frame carries a whole sheet of its own, and each control on it acts on that Frame. Nothing of the Frame is drawn outside its sheet but the size Tooltip and, with no room on it, three lone buttons.

Each control triggers a registry action, with its name, Tooltip, key and disabled reason, and has no code path of its own.

## The sheet

- **Four bead positions wide, five at the top as seen,** fixed, not a setting: what the content needs. The fifth holds the facts' row; at a Table turn it goes with the band to the side on top at the nearest quarter turn. Scale and zoom forms go by the four. The Frame card's keep-out rules hold on it.
- **Paper:** the margin color, opaque over the Canvas, corners `--margin-sheet-radius`. An inner border in `margin-line` stands `--margin-border-inset` in (`--margin-border-radius`), and a hairline of it round the outside, so the sheet reads on a Canvas of nearly the same color. Nothing else is drawn on the paper.
- **High contrast:** white with a heavier black edge.
- **Never in exports:** they print the Frame's beads only.
- **Stacking:** the sheet is part of the drawing. Its popovers open in the top layer, unscaled, and follow their button as the view moves. The Tool pill and Selection bar lie over it and take their own presses, and the sheet takes none where a Selection's handles reach under it.
- It is first drawn once the view is set and its forms have settled.

## Margin color

- **Auto** (the default) is the Canvas color one step off, hue kept: lighter in dark, darker in light. It follows the Canvas's Background, whatever the Frame's.
- **Picked:** the BackgroundColorPicker (CanvasBackground card) with an Auto swatch first. The swatch equal to the Canvas color carries a dot and says so, as picking it leaves no margin to see.
- **Remembered on the device,** not in the Project and no Undo step.
- **Its popover** also holds the Frame's own Background, the **Name and size on the margin** Switch and a line on what the margin is. A pick applies at once. It closes when a zoom takes its button away.
- **What sits on it:** words and icons in `ink` and `body`. The rulers take the grey nearest to `ruler` that still reads on the color, darker for every fifth number.

## Top band

`--margin-band-inset` in from the corner, two rows. Row one: Expand the Frame at the left, the Move bar in the middle, the tools at the right. Row two: the facts.

- **Expand the Frame** in the very corner, on every Frame.
- **Move bar:** a pill in `ink` (`--frame-handle-length` by `--frame-handle-thickness`) in a larger hit area (`--frame-handle-hit-width`), `accent` while dragged, cursor `grab`. It moves the Frame with its beads, always, with rows done too.
- **Tools** (`--margin-tool`, no fill): Mirror the whole Frame, Rotate Frame, Edit Frame, Export, Add to Shelf, Margin color, a divider, Remove Frame, and last always **···**. Mirror and Rotate show only on a Frame that can be turned, Edit only on one that can be resized. Remove Frame is `ink` on the paper and `danger` on hover.
- **Short of room** tools go under **···** alone, in this order: Remove Frame, Add to Shelf, Export, Margin color, Mirror, Rotate, Edit Frame last. The order in the band stays. What fits depends on how many beads wide the Frame is, never on the zoom.

### The facts

Row two, over the column numbers: who the Frame is, drawn as [The top line](#the-top-line) draws it, same parts, order, type and editors, no fills, one pencil after the last button that has one. It is `--margin-tool-compact` tall, `--space-2` under row one, from `--space-6` inside `--margin-band-inset` at the left to `--margin-band-inset` at the right. An empty name or maker shows a prompt.

- **Short of room** the estimated size leaves, then the maker; then the name is cut with an ellipsis, to `--margin-name-least`; then the Bead leaves, then the size, and last the name. **The Technique and its settings never leave and are never cut;** on a Frame under five beads wide, where a long language has no room, they scroll along.
- **Name and maker** are edited in place in a field floated over the words (TextField card). Escape or Cancel closes; a press outside keeps what was typed, and Undo takes it back. The maker's name is the Project's Name on exports (NameOnExports card).
- **Technique** opens its PanelPicker, and with a row marked done asks first. A **setting** opens a stepper in a popover, each step applied at once; with a row done it is off with its reason.
- The sheet is the only place on the Canvas that shows the Frame's name.
- **Input:** on touch the two rows' hit areas meet halfway between them and never overlap. Tab goes along row one, then row two. Enter on a fact opens it and marks no row done.
- **Name and size on the margin** (on by default, kept on the device), off, hides the row and the foot's facts; the sheet keeps its height.

### Mirror the whole Frame

- Makes the whole Frame the Mirror's Area and shows the Mirror bar (ContextBar card), as one Undo step. A Canvas Area is dropped, its Mode and Axes kept; on a Custom frame the Axes become the shape's own. Pressed while on, it turns the Mirror off. It works with rows done.
- **On** it is filled `accent`, not Edit Frame's `ink`: Edit Frame is a mode, the Mirror a setting that stays on. Its name says what the next press does.
- A Mirror drag that begins on the sheet is refused like any press on the margin.

## Foot

At the bottom-left as seen, upright at every turn, straight on the paper with no fill or rules: the **color legend**, then **Letters**, **Color counts** and **Bead order** with their switches; Row progress fills the rest.

- **One line or two:** one where the facts, whole, and the strip with its track fit; else the facts stand over the strip.
- **Short of room** the facts leave in this order: Bead order, Color counts, Letters, the legend last.
- **Legend:** a disc (`--margin-legend-disc`) with its Swatch letter per color in the Frame, in the Palette's order, eight at most and then how many more. Beads needed holds the counts.
- **Letters, Color counts and Bead order** are the Frame's settings, saved with the Project; what they draw is the BeadBoard card. Letters also print, and stand upright on screen however anything is turned. Color counts and Bead order are off and disabled while row marks are hidden.

## Row progress strip

The one place Row progress is kept: **Back a row** (`secondary`, its arrow alone too), the **counter**, the **track** (ProgressBar card, The track), **Reset progress**, **Show row marks** and **Row done**, primary and the only filled `accent` button. It is `--margin-strip` tall.

- **Counter:** the row by the number its ruler and the printed chart give it. Peyote's first strand and a Drop's rows woven together are named together. A Custom frame names its round, part or strand. After the last pass it says the Pattern is done, with a check, so the end can't be read as the last row.
- **Track:** never narrower than `--margin-track`; its whole groove shows, with a `switch-off` edge.
- **Row done and Back a row never move the view.** The keys are Enter and Shift+Enter, never Space: Space with a drag pans, and a pan must not mark rows. A held key acts once.
- **Arrows** point from the current row to the next as they lie on screen, whatever is turned. Brick stitch turns them round once the rows under its widest are next.
- **Reset progress** always asks, is no Undo step, and is off until a row is done.
- **Show row marks** only hides the marks: the counter, the keys, the track and the lock go on. It is the Frame's setting, saved with the Project, and no Undo step. While the marks are hidden it is filled `accent`, so they are not forgotten.
- **Short of room,** in this order: the counter shortens, the track goes, Back a row's words, Row done's words. Back a row, the two icons and Row done are never dropped. Where even those don't fit, or the sheet is bare, there is no strip, as a Frame that small is not being woven from; the keys still work.
- **On a touch screen larger than a phone's,** the buttons are as [below](#on-a-touch-screen). Desktop, phone and the Homepage keep today's strip.
- **On the Homepage** the Welcome cuff and the demo show the same strip. The cuff's keeps its own paper, has no Reset progress or Show row marks, and leaves Enter to the page.

### On a touch screen

The sheet on the Canvas, on any touch screen larger than a phone's. Approved 2027-01-02 (ticket 1564), not yet in the app: ticket 1565.

- The strip is 34px and **Back a row** and **Row done** stand at its two ends, at the sheet's own scale: 32px tall, 112px and 132px wide, `radius-sm`, words alone with no arrow, each with a 44px hit area.
- **Reset progress** and **Show row marks** are 40px wide. The counter is at least 132px, so nothing shifts from row to row.
- **Short of room,** in the order above, each button becomes its arrow alone, 52px (Back a row) and 64px (Row done) wide.
- Row done stays the only filled `accent` button.

### One way to weave

- A Frame is woven the one way its Technique is, counted in its own rows: loom from the first row to the last; peyote from the last to the first, or from the first where the last leaves the third row no edge to start at; brick stitch from its widest row, up and then down.
- **No turn** of the Canvas, the Table or the Frame changes progress or asks anything.
- **A Custom frame** goes by its Row order: a Triangle or Warped Square by rounds from the centre; a Kite by rows from its point; a Star or Kaleidocycle part by part, then its joins; a Fringe earring's top, then its strands from the left. A top with a widest row starts there, up and then down, a Long diamond at the lowest of them. A Looped fringe goes from the outermost loop in.
- **Opening a Project** brings the current pass into view the shortest way, the zoom untouched; a pass already in view moves nothing.

### The lock

- A row marked done is locked against drawing. A drawing it holds back says so once a stroke, in an info toast.
- **What else waits** (the Frame's size, the Technique's settings) says so and names the smaller step, Reset progress, never Remove Frame.
- The words are always "marked done" and "Row done", never "finished".

## Zoom forms

The sheet is drawn at a **scale** (`MARGIN_PX.scale`), 1 where its band is `--margin-band-full`, and everything on it grows and shrinks with the beads in one layout.

- **Full:** down to the floor, on every device. There the tools are tiny, and on touch their hit areas meet: accepted, so that a pinch never changes the layout and no zoom loses the tools. Borders snap to whole device pixels.
- **Bare,** under the floor: only the **Move bar** with Expand the Frame at its left and **···** at its right, unscaled, over the middle of the Frame's top edge and never over its line or beads. There is no paper; the margin is still kept clear. **···** holds every tool.
- A sheet too narrow for even the narrowest row shows the same three over it.

## The ··· Frame popover

Everything about this Frame in one popover (`--frame-popover-width`). It grows from **···**, below it where there is room and else above, and is never taller than that room, so it stays on screen and never covers the Canvas strip. Unfolding a section never changes its side. Escape or a press outside closes it.

1. **Head:** the name over the Technique or shape and the size.
2. **Tools as tiles** (`--frame-popover-tile`), an icon over a short word, three across, two in a very narrow window; one Tab stop. A tile closes the popover and does what the band's button does. **Rotate** alone keeps it open in its place, to be pressed again.
3. **Folded sections,** each with a summary, kept as they were left on the device:
   - **Names:** saved on Enter, on leaving the field or as the popover closes; Escape puts the name back.
   - **Bead and Technique.** With rows done the settings are off with Reset progress beside them, the Technique asks first and the Bead stays on. Another Bead always asks. Peyote is not offered on a Fringe earring, unless it was saved in it.
   - **Size:** Width, Height and a stepper per edge, named **as the Frame lies on screen**, then the estimated size. A Custom frame has its shape's steppers instead; a Fringe earring also steppers for its Width's two ends. Off with rows done, with Reset progress beside.
   - **Row progress:** the strip's controls, with switches for the row marks, Color counts and Bead order.
   - **Beads needed** (BeadsNeeded card).

## Rotate Frame waits under the pointer

The band turns with the Frame at once and the view does not scroll, so the button would leave the pointer. The next press needs no aim:

- A pointer's press on the band's Rotate Frame leaves a **copy** where it was pressed, lifted off the paper (`elevated`, `overlay-line`, `radius-lg`, `elevation-3`). A press on it turns the Frame again, by the same action.
- It fades `--rotate-copy-wait` after the pointer leaves, over `--rotate-copy-fade`, and stays if the pointer is back in time. On touch it leaves `--rotate-copy-tap-hold` after the last tap.
- When the band's own button arrives under it, it goes with no fade.
- A press from the keyboard or from **···** leaves none. The Selection bar's Rotate follows the same rules (ContextBar card).

## Edit Frame: hot corners

- While on, the sheet's outer edge is dashed in `accent`, and the eight handles (Handle card) stand in `accent` on the Frame's line. The size Tooltip shows beside the hot corner. Drawing works right up to the edge.
- **On a turned Frame** each handle moves the edge under it, the opposite one staying put; sizes are given as seen.
- **With a row marked done** it is disabled where it stands and still focusable, with its reason. It is off whenever a Project opens.

## Rulers and the current pass

- The Frame's rulers stand at its left and top as seen, at every turn (Rulers card).
- **The current pass** is a `marker` pill on its number, `canvas` on it, on the one ruler that numbers it. Where it has no number it is a **tick** in `marker` on the Frame's line.
- **On Row done** the pill or tick glides to the next number (interaction-and-motion.md, Row progress).
- None on a Custom frame, once every pass is done, or bare.

## Expand the Frame

For weaving from the screen: the Frame as large as the room round it allows. One layout with a mouse or on touch, in three forms: a wide Frame, a long Frame and a phone.

- **The button** is the band's first; while expanded it is **Back to the Canvas**. Its name changes with the state, so there is no `aria-pressed`. Each change is announced.
- **The Frame is all there is:** nothing of the Canvas or another Frame is drawn, at any zoom. A Selection off the Frame is let go. Drawing on the Frame is as ever.
- **The sheet** covers the drawing area, `space-4` in from its edges, with no **···**, Move bar or inner border.
- **Only Back to the Canvas and Escape leave,** Escape once an open popover, panel, menu or Selection has had it. The view comes back as it was. It is not saved: a reload or another Project opens unexpanded. Remove Frame goes back.

### The top line

One row: Back to the Canvas in the corner, the facts as one sentence, the tools at the right end. In a window under 960px the facts take a second row, on touch as close under the first as on the Canvas's sheet.

- **Facts:** the name (`--margin-roomy-name`, `ink`), the maker, the Technique with its settings, the size, the estimated size and the Bead, `type-small` `muted`, no chips, one pencil at the end.
- **Each part is its own button** and opens its editor, the Bead's with Brand, Type and Size in a popover (`--margin-bead-popover`), where a pick asks first; on hover its words turn `ink` and are underlined. The estimated size is always plain text, and on touch the size too, as Edit Frame changes it there.
- **Short of room** the estimated size goes, then the name and maker are cut, then the Bead. The Technique and size stay whole.
- **Tools** are the band's own buttons. Export and Margin color open under theirs; nothing unfolds in place.
- **The save ring,** while shown, stands at the sheet's top-right, and the tools end left of it.
- **With Name and size off** only the facts go.

### Wide and long Frames

A Frame is **wide** where it is wider for its height than the sheet's room, else **long**. Beads needed is the shared table with every color (BeadsNeeded card, On the expanded sheet). A press on its heading folds it to the heading (name, total, switches), folded on a first visit and kept per device; the fit takes the room freed.

- **Wide:** the table stands at the foot on Row progress, the Tool pill between it and the Frame. The table scrolls what doesn't fit.
- **Long:** the Tool pill stands upright on its left, and the table is a column (`--legend-column` at least) at the sheet's right edge. Where the whole Frame would be more than 5% larger with the table, folded, under it, the table goes there, and opening it never moves it.
- **Centring:** side to side the Frame stands in the middle of the sheet, or only as far from it as it must; up and down in the middle of its room.

### The Tool pill

The pill (ToolPill card) goes to the free side whatever its Canvas edge: under a wide Frame, left of a long one. It can be moved to any of four places round the Frame; where that costs the Frame room the fit counts it, and the top line and table never move for it. A move holds until Back to the Canvas; the device's own edge is never changed.

### Fit and moves

- **Fit** counts on each side only what stands there. It shows the whole Frame where its beads are still large enough to weave by (`MARGIN_PX.expanded.fit`, `least`). Else it opens at the reading size (`reading`, never more than its short way holds) with the current pass in view, and runs on along its long way. The least is smaller on touch, held closer.
- **Moves:** a drag, wheel or two-finger pan scrolls the Frame inside its room and stops at its ends; a way it fits whole doesn't move. Zoom goes out as far as the whole Frame, and in to twice the fit or the Canvas's own ceiling, whichever is more. The strip's Fit goes back to how it opened. A twist doesn't turn the Canvas.
- **Row done keeps the current pass in view** here, unlike on the Canvas.
- **Zoomed in** the Frame grows until it meets the closest part. Where it runs off its room its line is not drawn, and the numbers stay at the window's edge over the beads passing under. No press or stroke on the paper reaches a bead hidden there.
- **Numbers** are larger, every row and column where they fit, and keep their size while zooming.
- **Row progress** alone runs across the bottom, and stays at its least rather than go.

### Expanded on a phone

A window led by touch and small on its shorter side, either way up. The same layout with less on it:

- **The Canvas strip is hidden** until Back to the Canvas, and with it all it holds; Export is on the sheet below too. The Frame's sheet runs to the screen's edges inside the safe-area insets.
- **Top row** (`--margin-phone-gutter`): Back to the Canvas, the name as plain text, Undo, Redo and **Frame tools**. On its side, the corner buttons stand in a column at the right, or in a row where that draws bigger beads.
- **The Frame** has only its rulers and a little paper round it. No button lies over a bead.
- **Beads needed** is one line of swatches with counts that scrolls along, by the Tool pill. A press on a color opens Frame tools at Beads needed; closed, the focus goes back to that color.
- **Tool pill:** at the bottom, horizontal, not moved, with no recent colors.
- **Row progress:** upright a line under the pill, its track a groove (`--margin-phone-track`) along the top edge; on its side it shares the pill's row, and the track goes first. Back a row and Row done are never dropped.
- **Frame tools** is a bottom sheet, `--margin-phone-clear` short of the screen's top at most; on its side a sheet from the right (`--margin-phone-sheet`). It is a modal dialog with the facts, a line each, the tools as the popover's tiles, and Beads needed with Letters.
- The Pattern is never turned to fit the screen better.

### Expanded on an iPad

Approved 2027-01-02 (ticket 1561), not yet in the app: ticket 1562.

Any touch screen larger than a phone's, either way up. It takes the top line's place; the rest above holds.

- **No Canvas strip and no top line.** Two groups stand in the sheet's top corners. Every control is `--margin-phone-gutter` square (44px), `radius-md`, with no surface, one more trigger of today's action.
- **Top left:** Back to the Canvas, Undo, Redo: a column beside a long Frame, a row over a wide one.
- **Top right:** zoom in, zoom out, Fit (the strip's), a divider, Language as the globe alone, **···**.
- **The seven Frame tools** are in sight, in the popover's order (Mirror, Rotate, Edit Frame, Export, Shelf, Margin color, Remove). Beside a long Frame they are its tiles near the foot of Beads needed's column, which scrolls above them ([Row progress](#row-progress-on-an-expanded-ipad) stands at the foot). Over a wide Frame, and one with Beads needed under it, they are icons in the row after Redo, a divider before the first and before Remove. Remove is as quiet as the rest. One that is on or open shows it, and its popover opens beside it.
- **···** opens a popover (248px) with the facts, a line each, opening their editors as on the phone's sheet, the size too: name, maker, Technique, size, Bead. Where the save ring would show it has the dot of the strip's Project, hidden while open, and the popover starts with a **Save** row (SaveReminder card).
- **Gone** until Back to the Canvas: all else on the strip, and the save ring.
- **Nothing covers** a bead, a number or the Frame's line, zoomed in too; an open popover may. No two controls overlap. The fit counts nothing at the top beside a long Frame, and the 48px row over a wide one.
- **Beads needed** beside a long Frame: BeadsNeeded card. **The needle:** BeadBoard card.
- **Tab order:** Back to the Canvas, Undo, Redo, the tools in the row, zoom, Language, **···**, Beads needed, the tiles, Row progress. The popover gives focus back to **···**.

#### Row progress on an expanded iPad

Approved 2027-01-02 (ticket 1564), not yet in the app: ticket 1566, built with 1562 and 1563.

- **The strip is its track alone,** 8px, across the bottom. The rest stands with Beads needed, and the fit counts the 8px.
- **Beside a long Frame:** a block at the foot of Beads needed's column, 252px, under the tools' tiles, a hairline between. First line, 44px: the counter, then Reset progress and Show row marks (44px square) at the right. Second: **Back a row**, a 56px square with its arrow alone, and **Row done** filling the rest, 56px tall, its words alone. Beads needed scrolls above tiles and block.
- **Under a wide Frame:** one line with Beads needed's heading and switches, after a divider: counter, Reset progress, Show row marks, Back a row (44px square, its arrow alone), Row done (160 × 44px).
- **Where that line doesn't fit** (an upright iPad, a mini, a long counter), and where Beads needed stands under a long Frame, Row progress takes a 44px line of its own under Beads needed's, above the track.
- **The counter** is at least 132px, and takes its short form where its words don't fit.
- **No arrow on Row done:** the current row's rim, needle and ruler pill already show which row is next. Back a row's arrow still points as the rows lie on screen.
- Buttons are `radius-md`. Row done stays the only filled `accent` button. Tab order is unchanged, Row progress last.

## Sizes and input

- On a coarse pointer every control on the sheet has a `touch-target` hit area at the sheet's own scale, and none overlaps another in the band, so fewer tools fit than with a mouse. Strip buttons are as tall and only as wide as drawn (on a touch screen larger than a phone's: [Row progress](#on-a-touch-screen)).
- Bare, the three stand higher on touch, so a finger on the Frame's first row reaches the bead.

## Accessibility

- **Tab order:** Expand the Frame, each chip, the Move bar (arrows move the Frame, with Shift resize it), the tools as one stop, then Row progress as one stop. Expanded: Back to the Canvas, the facts, the tools, Beads needed, Row progress.
- Focus goes with Expand the Frame to Back to the Canvas and back, and to **···** when its popover closes.
- Edit Frame, Mirror and Show row marks are `aria-pressed`. The copy of Rotate Frame is `aria-hidden` with no Tab stop; each turn is announced once.
- Each step of Row progress is announced once, in the counter's words.
