# ContextBar: the bar anchored to a Selection or to the Mirror's Area, and the Area sheet under it (`src/components/tools/ContextBar.vue`, `MirrorBarItems.vue`, `AreaMoveGrip.vue`; the sheet is drawn by `src/rendering/overlayRenderer.ts`)

One component with two sets of items: the **Selection bar** and the **Mirror bar**. Both can be on screen at once, each with its own area. Edit Frame has no bar: its tools are on the Frame's margin (MarginSheet card).

## Area sheet

What a rectangle Selection and the Mirror's Canvas Area both wear. A Piece's shape and the whole Frame as the Mirror's Area have none.

- **Color:** a Selection's is `marker`, the Mirror's Area's `mirror`, told apart by lightness as well as hue. Everything of an area is drawn in its own color.
- **Line:** inside the edge of the beads' own box. Lines that all lie on the same half-bead shift leave no half bead for it, so nothing shows between line and band.
- **Band:** round the line (`--area-band`, filled at `--area-band-fill`, its outer edge at `--area-band-edge`, corners `radius-sm`), the same on screen at every zoom. Nothing is drawn on it, so it shows exactly what is selected. A press on it goes to the tool, as on the Canvas.
- **Cut half positions:** where the half-bead shift leaves half a position inside the rectangle, that half is covered with `canvas` at `--area-cut` and then the band's fill, so it reads as outside. Select, Fill, Paste and Mirror skip it. On brick and peyote the line steps round the whole beads only, so the covered halves lie outside it.
- **Handles:** the Handle card's, on the band's outer corners and edges, always there: no edit mode. An area of fewer than five beads has none, only its inside to move. The size Tooltip stands beside the handle under the pointer.
- **Move grip:** the bar's first item (`--area-move-grip`, cursor `grab`) and a Tab stop of its own. A drag moves the area as one Undo step, an arrow by one bead.
- **While drawing, panning or pinching** the sheet stays and the bar hides. It is never in exports.

## Look

- `ink` fill, `canvas` icons and text, `radius-sm`, `elevation-3`; in dark a `line-strong` edge and no shadow. `z-context-bar`.
- **Size:** `--selbar-height` tall, `--selbar-height-touch` on touch; square buttons, icon only. The first and last items' outer corners run parallel to the bar's.
- **Hover and press** mix `canvas` into the bar. What is on (an Axis chip, the chosen Mode, Replace color while its strip is open) is `canvas` with `ink` on it, and hover and press only dim it, so it stays readable. The accent is not used: it does not read on `ink`. The focus ring is `canvas`.
- **Remove selected beads** is the one destructive item: its icon is `--selbar-danger`, after a divider.

## Placement

- **A sheet's bar** stands above it, never on the area or its band, `--area-bar-gap` off: a mouse's reach of the handles, so they are whole and can be grabbed beside the bar.
- **A Piece's bar** stands just above the shape itself.
- **The whole Frame's Mirror bar** stands above the margin sheet, or below it with no room above, so it never covers the band's tools or the Frame. With the margin in its bare form it stands above the Move bar.
- **In the canvas box:** centred on its area, at its own width, clamped inside the box, flipped below where there is no room above, clear of the Tool pill.
- **It stays with its area.** The clamp holds only while the bar still sits beside it. Panned away, the bar goes with it, passing under the Tool pill rather than hopping clear of it; wholly outside the box it is hidden, so Tab never reaches it.
- **Where the two bars meet** the Selection's lies on top, until the Mirror bar takes focus and comes up, so a bar Tab reaches is never hidden.
- **While the area is resized or moved** the bar shrinks to its size alone, in place, changing as the area does, and grows back on release: one bar that never jumps.

## Selection bar

- **A Selection is one rectangle, or one Piece's exact shape** (ADR 0051), holes and other Pieces' beads left out. Nothing combines rectangles, so there is no Add or Subtract. Select all makes one rectangle: the Frame's inside, or with no Frame round every bead.
- **A Piece's shape** has a `marker` outline round its beads and round each hole, along each bead's own edges, and no handles: it can't be resized. Its size and its Frame are its bounding rectangle's.
- **Moving a Piece** carries its beads, by whole beads, keeping its shape; on peyote and brick every other line may slide a bead so they keep touching, and with a Drop above 1 it goes a whole Drop at a time. It passes over other beads, which show again behind it. Let go over beads, it takes their places, and one Undo brings them back. Over the Frame's margin, past its edge or in a row marked done it waits at the last place it could lie. An arrow never covers a bead, as each step lands at once and would eat it: the not-allowed cue says so.

### Items, in order

Move grip · size · Replace color · Select all · Copy, Cut, Paste, Add to Shelf · Fill, Frame, Rotate, Mirror, Export, Remove line · Remove selected beads.

- **Size** is the rectangle in beads with its estimated size, not a count of the beads in it.
- **Only what applies is there:** Select all under the Select tool, Paste while something is copied, Remove line with a line of the Frame selected. The rest stay, off with their reason in the Tooltip.
- **Replace color** opens the ReplaceColor strip for the selected beads. It shows their colors as rounds (`--selbar-round`, parted by `--selbar-round-ring`), most used first, three at most and then how many more. It never folds.
- **Paste** enters paste mode and stamps nothing.
- **Add to Shelf** is the Shelf card's. There is no New Project from a Selection: a Project is made of a Motif, from the Shelf.
- **Frame** sets the Frame to the Selection, or moves it there.
- **Rotate** turns the Selection a quarter clockwise about its centre; the beads under its new place are covered, the Frame stays (ADR 0052). It is off where the Selection reaches into rows marked done.
- **Mirror** makes the Selection's rectangle the Mirror's Area, any Mirror before it dropped, and lets the Selection go. Off on a Frame Selection: the Frame mirrors whole, from its margin.
- **Export** opens the ExportPanel for the Selection alone; pressed again it closes. Off on a Custom frame.
- **Remove line** asks first where the line has rows marked done. **Remove selected beads** asks first when the Selection holds every bead, as it would wipe the drawing.

### Rotate waits under the pointer

The turned Selection takes its bar away, so a pointer's press on Rotate leaves a copy of the button, lifted, where it was pressed. Pressed again it turns again at once, so four presses without moving give a whole turn.

- It goes `--rotate-copy-wait` after the pointer leaves it, fading over `--rotate-copy-fade`; on touch `--rotate-copy-tap-hold` after the last tap. It goes at once when the bar's own Rotate is back under it, and with the Selection, a press on the Canvas or paste mode.
- From the **…** menu it stands centred where the item was pressed.
- It is hidden from assistive technology and no Tab stop, as Rotate is already there once. A key leaves no copy.

### Paste mode

There is no bar. Copy and Cut let the Selection go and arm the paste (ADR 0016). Escape or another tool leaves it; touch has no Escape, so Undo or a second tap on Select does too. Touch has no hover preview either, so a toast says what to tap. Turning the copy is the ToolPill card's.

## Mirror bar

Size · Mode · Left–right, Top–bottom, Radial · Close mirror.

- **One Mirror per Project** (ADR 0082), saved with it, off by default. Its Area is a rectangle on the Canvas or a whole Frame, never part of a Frame. A new one takes the place of the last and keeps its Mode, Axes and counts; the first has Mirror with Left–right on.
- **Three ways to make one:** the Mirror tile and a drag (ToolPill card), the Mirror tool on a Frame's margin (MarginSheet card), and Mirror on the Selection bar.
- **Mirror mode** marks the Area with the Select tool's own drag, drawn in `mirror`. One bead makes no Area. A drag that begins on a Frame or its margin is refused. With a mouse the lit tile and the cursor say the mode; on touch a toast does, while the Mirror has no Area.
- **The Area's handles** take a press under any tool that draws, and the press places no bead; the inside stays the tool's, but in Mirror mode a drag inside moves the Area. While a Selection exists the handles are the Selection's.
- **The Area is a border for Fill,** from inside and from outside. A Fill is not mirrored.
- **The whole Frame** as the Area has no outline or handles: the Frame's line is its edge.

### On the Canvas

Shown under every tool, whatever the Rulers switch says, and never in exports.

- **Axis lines:** `mirror`, `--mirror-axis-width`, `--mirror-axis-dash`, across the Area; a count of N cuts it into N+1 equal strips.
- **Radial:** a ring at the centre. In Mirror mode the Fold's mirror lines run through it, the first full and the others at `--mirror-axis-soft`; in Repeat its rays run out from it. On a Custom frame they follow the shape's own Axes.
- **Counterparts** are previewed under Paint, Eraser and Paste (BeadHover card). One that would land outside the Area, in a Frame's margin, off the shape or in a row marked done is dropped silently, and a stroke outside the Area is not mirrored.

### Items

- **Mode:** Mirror or Repeat, a radio group. No Off: Close mirror is the way out.
- **Axis chips** are toggles. Left–right and Top–bottom may be on together. Radial turns them off and remembers them. One is always on: pressing the last one does nothing.
- **A chip that is on** carries its Stepper in the same border: an Axis count, or Radial's Fold, 2 or 4 only, the turns a grid takes exactly.
- **The Area fits its settings** (ADR 0095). A Canvas Area grows right and down to the nearest Fitting size when a setting needs it, as one Undo step with it, and a Message says what it grew for; it never shrinks by itself. Handles and the marking drag stick to Fitting sizes, the opposite edge kept, and never change a count; the same Message shows on release where the Area ended bigger than asked. The whole Frame is never resized, so only the counts it fits are offered. A saved count that does not fit acts as the nearest fitting one below and is kept.
- **Off, with the reason in the Tooltip:** a direction the whole Frame is one bead across, an Axis or count the half-bead shift has no exact image for, and Fold 4 on a Frame that is not square or on peyote and brick at any size. On those the reason names the Technique, not the size.
- **On a Custom frame** the Axes are the shape's own: a note in place of the chips. The Mode still switches, but Repeat needs a Radial shape, and the note says so.
- **Close mirror** drops the Area and keeps the settings for the next one. It changes no bead, so it is not `--selbar-danger`.
- **Undo:** making, moving, resizing and closing the Area are a step each. A bar setting that grows nothing is none.

## Sizes and input

- **No two hit areas overlap,** and none is smaller than `--hit-min`, or `touch-target` on touch: items stand further apart there. The Mirror bar's controls are `--mirror-bar-control`, `--mirror-bar-control-touch` on touch.
- **The Selection bar waits a moment** after each new, resized or moved Selection before its buttons answer, so the tap that selects never presses one. Shortcuts and Rotate's copy don't wait.

### Too narrow

- **Selection bar:** the size leaves first, for a chip of the bar's look on the side away from the Selection, whole. Then the last items fold into **…**, Remove selected beads first.
- **Mirror bar:** the size drops, then the bar scrolls sideways on one row with no scrollbar, and what takes focus scrolls into view. Nothing folds: every control stays one press away. Only here hit areas end at the bar's own height, as its box cuts them.

## Accessibility

- Each bar is a `toolbar` with a name of its own and one Tab stop besides its grip; arrows walk it. The Mirror bar comes right after the Selection bar.
- Every button has a name and a Tooltip with its key. What is off is `aria-disabled` and still takes focus, so its reason can be read.
- Escape in Mirror mode goes to Paint and keeps the Mirror.
