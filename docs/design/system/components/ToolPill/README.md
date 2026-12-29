# ToolPill: the tools as a floating pill over the drawing, and its color popover (`src/components/tools/ToolPill.vue`, `ColorPopover.vue`, `ColorPopoverBody.vue`)

The active tool, its neighbors and the chosen color with its recents. It holds only tools and the color control. Pen or Mouse mode is in Menu (MenuPanel card).

## Look

- **The pill:** `elevated`, a `line` border, `elevation-float`, `radius-full`, `pill-thickness` across. It casts its shadow in dark too, where every other elevation is `none`: over light beads the edge alone does not part it from them. High contrast casts none and has a `line-strong` border. Only the pill and the Radial toolbox cast it.
- **Grip:** a `muted` bar at the leading end, at least 3:1 on the pill in every theme, cursor `grab`.
- **Tiles:** `radius-lg`, icon `muted`, `hover-fill` and `ink` on hover, `press-fill` pressed. The tile at the far end is round, parallel to the pill's end.
- **A tile that is on** (the active tool, a lit Mirror or Paste, the color tile while its popover is open) is `panel` inside an `ink` outline (`--pill-tile-outline`), so it shows by shape and not by color alone. The active tool's icon is `accent-strong`. The focus ring stands `--pill-tile-focus-offset` outside, clear of the outline.
- **Hotkey digit:** on the tile's top-right corner in a notch of the pill's own fill (`--key-notch-ring`, `--key-notch-layer`), so no outline, fill or ring runs against it. A device led by touch hides the digits until a real key is pressed.
- **Color tile:** the `palette` icon filled with the chosen color and outlined in `ink`, its dabs in the swatch mark color that reads on it, so a white or black color stays visible in every theme. The palette shape tells it from the round recents. With no color chosen it is empty and `muted`.
- **Recents:** the three colors used before the chosen one, round, with an inset `field-line` ring.

## The tiles

- **Order, leading end first:** the grip, Paint, Fill, Select, Eraser, Hand, Piece, Mirror, then Paste while something is copied, a divider, the color tile, the recents. On a side of the screen the leading end is the top.
- **A tile's key is its place** (ADR 0084), from one list the keys, the digits and the Keyboard shortcuts dialog all read. A tile added later takes the next digit; Paste keeps its own while hidden.
- **Mirror** is a mode, not a tool: lit while the Mirror is on, beside the lit tool. A press enters Mirror mode, where a drag on the Canvas makes the Area (ContextBar card, Mirror bar). The Area made, the tool lit before it is lit again, so the next stroke paints mirrored. Another tool, a second press or Escape leaves the mode and keeps the Mirror.
- **Paste** enters paste mode and stamps nothing. It is the lit tile while that lasts.
- **Turn the copy** stands after Paste in paste mode and turns the copy a quarter clockwise; four presses give it back as taken, and a new copy starts unturned. It is an action: never lit, no digit. Each turn is announced, and on touch, with no hover preview, a toast says it.
- **While Pick color from canvas waits for a bead** no tool tile is lit: the next press picks, it does not draw.
- **On touch, a tile's first tap says its name and what it does** in a toast, and still does its job. Once per tile on a device.
- **While the Canvas is read-only** every tile is off, with the reason.

## Color control

- **The tile** opens the color popover. No key opens it. The pill never changes length with the color.
- **A recent** picks its color at once and moves it to the front. The chosen color is never among them. More are kept on the device than the pill shows. They stay in their own slots in the Palette too (PaletteSwatches card).
- **Recents show only while the whole pill fits** along its edge.

## Color popover

- **Look:** `--palette-popover-width`, `overlay-fill`, `overlay-line`, `radius-xl`, `elevation-3`; the same width always. It opens with the pop motion ([interaction-and-motion.md](../../interaction-and-motion.md)).
- **Placement:** beside the pill toward the Canvas, `pill-gap` off, centred on its tile and `float-edge` inside the screen, never under the pill. It is in the app shell at `z-popover`, so nothing in the canvas box clips or covers it. Taller than the screen, it scrolls inside.
- **Head:** the chosen color's swatch, name and hex, the Edit Palette pencil and Close. In Edit Palette the pencil is a check in `accent` on `press-fill`, plainly another button. It is there whenever there is something to edit, a color or a letter.
- **Under it** the Palette (PaletteSwatches card), with the **Letters** switch at the end of its label line: the Canvas's own, for the swatches and every bead on the Canvas. The Frame has its own switch.
- **Convert image's Change picker** (FoundColorRow card) shows the same body, with no Letters and no Edit Palette.
- **Choosing a color closes it.** So do Close, Escape and a press outside, which only closes. In Edit Palette, Escape leaves the mode first.

## Placement

- **Four places:** left, top, right, bottom (the default), kept on the device (ADR 0020). It floats over the drawing area, `pill-gap` in from its edge and centred along it, upright on a side. The drawing runs behind it. It never covers the Canvas strip.
- **Stacking:** `z-canvas-overlay`, over the beads and the Frame, under toasts, popovers and dialogs.
- **Fit keeps the Frame's whole sheet clear of it,** with air round it, or with no Frame the drawn beads and their rulers.
- **Hidden** with no Project open, and while the Replace color strip takes its row along the bottom.
- **While a Frame is expanded** it stands against the Frame, on its free side: under a wide one, upright left of a long one. A move holds until Back to the Canvas, which puts it back on its own edge. On a phone it stands at the bottom and is not moved (MarginSheet card).

## Moving it

- **A mouse drags the whole pill, a finger or pen only its grip,** so a swipe along the tiles scrolls them.
- **While dragged** it lifts (`elevation-3`), follows the pointer and shows its four places, round the Frame while one is expanded, the nearest in `accent`; let go, it snaps there. A drag closes the popover and never paints.
- **A place's edge** is `muted` dashes over a solid `elevated` line, so one of the two shows on any background or picture.
- **A mouse or pen over the grip** shows the places too, none lit. A finger's tap doesn't flash them.
- **By keys:** arrows on the grip move the pill to that edge. Menu has the same choice under Preferences.

## Sizes and input

- **Where the pill is longer than its edge** (a phone) the recents go first. Then the tiles between Paint and the color tile scroll, with no scrollbar, and fade out over `--pill-fade` at an end where one is cut, so the pill shows the tools go on. The grip, Paint and the color tile always stay whole. Tiles never shrink.
- Every tile has a `touch-target` hit area on touch.

## Accessibility

- A `toolbar`, one Tab stop; arrows move along it.
- The digit is drawn, not part of a tile's name. Mirror says whether it is on (`aria-pressed`), the color tile whether it is open (`aria-expanded`) and which color is chosen.
- **Opened by a key,** the popover takes focus on the chosen swatch, or the first. Closing gives focus back to the tile. Opened by a pointer, focus stays.
- While the popover is open its tile shows no Tooltip, which would cover the head.
