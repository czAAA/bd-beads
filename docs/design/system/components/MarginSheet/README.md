# MarginSheet

The Frame's keep-out margin drawn as a sheet of drafting paper: its own color and inner border, who the Frame is and its tools in the top band, what weaving reads and Row progress along the foot, and the Frame's rulers. Every Frame carries its own sheet, all of it, and each control on it acts on its own Frame. It replaces the flat margin and the gutter controls of the Frame card: nothing of the Frame is drawn outside its sheet except the size Tooltip.

This card says what the sheet is now. Code comments name earlier rounds (drafting sheet, Calmer sheet, ticket numbers); their history is in git. Design canvases: `../bd-beads-ux/keep-out-margin/` and those linked on tickets 0655, 1168, 1276 and 1289 in the private docs repo. Copy: `copy/frame.md`.

Every control here is a second trigger or the only trigger of a registry action, with its name, Tooltip, key and disabled reason, and no code path of its own.

## Width

- **4 bead positions on every side**, fixed, not a setting. The keep-out rules of the Frame card apply to them.
- 4 is what the content needs at 100% zoom, where a loom bead is 20px and the band **80px**: the top band holds the inset, the tool row and the column numbers; the bottom band the two-row foot (24px facts over the 26px strip, 12px up), clear of the Frame's line; the left band the row numbers. Three beads cannot hold it; five or more is empty paper.

## The sheet

- **Fill:** the margin color on the whole band, outer corners `--margin-sheet-radius` (12px), drawing geometry outside the radius scale. It is opaque over the Canvas and its positions; the Frame's own sheet sits on it.
- **Inner border:** 1px `margin-line`, inset `--margin-border-inset` (10px), corners `--margin-border-radius` (6px). Nothing else is drawn on the paper: no zone letters, no crop marks.
- **Edge:** a 1px `margin-line` hairline outside, so the sheet reads on a Canvas of nearly the same color.
- **High contrast:** white with a 2px black border and a 1px `margin-line` inner border.
- **Never in exports:** PNG and PDF print the Frame's beads only.
- **Stacking:** the sheet is part of the drawing and takes no z-index. Its popovers open in the top layer, so its scale never shrinks or moves them, and follow their button as the view pans, zooms or turns. The Tool pill and Selection bar are drawn over it and take their own presses; the band and foot take no press where a Selection's handles reach under them.
- It is first seen once the view is set and its forms have settled, not at a stand-in place.

## Margin color

- **Auto** (the default): the Canvas color one step off, toward white by 5% in dark and toward black by 5% in light, hue kept (Slate `#3b3e43` gives `#45484c`, Night `#202020` gives `#2b2b2b`, Linen `#f7f3ec` gives `#ebe7e0`, Studio `#fafafa` gives `#eeeeee`). On a Custom Canvas color it steps toward white where the Project is drawn in the dark look, toward black in the light one. It follows the Canvas layer's own Background, whatever the Frame's.
- **Picked:** BackgroundColorPicker (CanvasBackground card) with an **Auto** swatch first (split corner to corner, the Canvas color and the margin color), the theme's three Canvas colors, then Custom color. The swatch equal to the Canvas color carries a 6px dot (`ink` at 70%), the name "{color}, the Canvas color" and the Tooltip "Canvas color" over the hex; picking it leaves no margin visible.
- **Remembered on the device:** the position for the three, one Custom color for both themes. Not an Undo step.
- **The Margin color popover** (under its button, 4px; 12px padding) holds: "margin color" swatches with the name and hex line; "background", the Frame layer's own Background (three Canvas colors and Custom color); the **Name and size on the margin** Switch; and the line "The margin is the space around the Frame where you can’t draw. It holds the Frame’s tools, name and size." Picking applies at once; Escape or a press outside closes it, and it closes where the zoom or width takes its button away.
- **What sits on it:** text and icons are `ink` and `body`; the rulers take the nearest grey to the look's own `ruler` at 4.5:1 or more against the margin color, the 5th numbers at 7:1.

## Top band

14px in from the sheet's top-left, one row of 28px: **Expand the Frame** and the Frame's chips at the left, the **Move bar** centred, the **tools** at the right.

- **Expand the Frame** (`expand-frame`) in the very corner, on every Frame, Custom frames too.
- **Move bar:** the Frame card's Move handle (a 40 × 6 `ink` pill in a 56 × 28 hit area, `grab`; accent while dragged), with its name, Tooltip, keys and Tab stop.
- **Tools,** 28px icon buttons (`radius-md`, no fill, hover `ink` at 10%), in this order: **Mirror the whole Frame** (`mirror`), **Rotate Frame** (`rotate`), **Edit Frame** (`pencil`; on: `ink` fill, `canvas` icon), **Export** (`export`, the Export panel under this button, ExportPanel card), **Add to Shelf** (`add-to-shelf`, the whole Frame as a Motif named as the Frame is), **Margin color** (`palette`), a divider, **Remove Frame** (`delete`, `ink` on the paper, `danger` on hover and in its confirmation), and last always **···**. Mirror and Rotate Frame show only on a Frame that can be turned, Edit Frame only on one that can be resized.
- **One width rule:** as many tools as the band's width holds, at every zoom and pointer (what fits depends on how wide the Frame is in beads). The rest are under **···** alone, leaving in this order: Remove Frame, Add to Shelf, Export, Margin color, Mirror, Rotate, Edit Frame last. The band's order stays. The widths are worked out from this card's sizes (`bandTools`), not measured.

**Keyboard:** Expand the Frame, then each chip, the Move bar (whose arrows move the Frame, Shift resizes) and the tools are Tab stops in that order; the tools are one stop, ←/→, Home and End along them. Then Row progress, one stop.

### The chips

Who the Frame is, after Expand, 4px apart (12px on touch): the **name** (600 12, "Name this Frame" when empty), the **Technique**, each **setting** the Technique describes ("2-drop"), **"by {maker}"** ("Your name" when empty), then **Fold** (`chevron-down`; folded, Show the title block, `chevron-up`). A chip is 24px, `surface` fill, `radius-sm`, `type-small` `ink`, a 12px `muted` pencil 6px after the words, `elevated` on hover and while open, a 1px `line` edge in high contrast; the whole chip is the button.

- **Short of room** the maker leaves first, then the settings, then the Technique; the name and Fold stay. The name counts as 80px at least and ellipsizes before any tool leaves the band; a band too narrow for it even so has no name.
- **Name:** edits in place (Save, Cancel, "n/40" from 30 characters, TextField card), floated above the chip. Escape or Cancel closes; a press outside closes and keeps what was typed, which Undo takes back. On touch, Save and Cancel stand 44px apart, centre to centre, so their hit areas never overlap. The **maker's name** edits the same way and is the Project's Name on exports (NameOnExports card).
- **Technique** opens its PanelPicker; with a row marked done, another Technique asks first. A **setting** opens the panels' stepper in a popover, each step applied at once; with a row done it is off (`muted`) with its reason.
- The sheet is the only place the Canvas shows the Frame's name: it is not drawn under the Frame.

### Mirror the whole Frame

- Makes the whole Frame the Mirror's Area (a Canvas Area is dropped, its Mode and Axes kept, counts clamped; on a Custom frame the Axes become the shape's own), enters Mirror mode and shows the Mirror bar (ContextBar card); one Undo step. Pressed while on, it turns the Mirror off. It stays with rows done. A Mirror-mode drag that begins on the sheet is refused like any press on the margin.
- **On:** filled `accent` with `on-accent` icon, `aria-pressed`, in every theme. This is not Edit Frame's `ink` fill: Edit Frame is a mode, the Mirror a setting that stays on.
- **Tooltip:** "Mirror the whole Frame" off, "Mirror off" on.

## Foot

Bottom-left as seen, at every Canvas turn and for a turned Frame, upright (during a two-finger twist it leans with the Canvas until the next quarter turn), 14px in from the sides and 12px up, straight on the paper: no fill, rules or dividers. 12px apart: the **size** in beads ("40 × 11"), "·", the **estimated size** (`muted`), the **Bead** chip, the **color legend**, **Letters** with its switch; then **Row progress** filling the rest.

- **One line or two:** one line where the facts, whole, and the strip with its track fit; else the facts stand over the strip (4px; 8px on touch).
- **Short of room** the facts give up the cm first, then the size in beads, then the Bead chip, then Letters, the legend last. The Bead's label ends in an ellipsis, down to its first word, before a fact leaves.
- **Bead chip:** opens a popover (`--margin-bead-popover`) headed by the Bead's name, with Brand, Type and Size; a pick asks "Replace bead?". Its name and Tooltip keep the label whole.
- **Legend:** one 14px disc per Palette color in the Frame, in the Palette's order, holding its Swatch letter (white on dark beads, `ink` on light), "?" for a color with none; 8 at most, then "+n". Beads needed holds the counts.
- **Letters** is the Frame's setting, saved with the Project: the beads carry their letters, as PNG and PDF do, each upright on screen however anything is turned.
- **Fold** hides the other chips and the facts, the name and Row progress staying; kept for the session, for every Frame. **Name and size on the margin** (on by default, remembered on the device) hides the name too.

## Row progress strip

The one place Row progress is kept (the editor has no Progress bar): each Frame's strip holds its own. Left to right, 8px apart, `--margin-strip` (26px) tall: **Back a row** (quiet `text` button, `body`), the **counter** (`control`), the **track**, **Reset progress** and **Show row marks** (icon buttons), **Row done** (primary, the only filled button). Buttons are `--margin-done-compact` (24px) with `--margin-border-radius` corners, squarish as the chips. There is no settings button.

- **Counter:** "Row 5 of 30"; on peyote, where a line takes two passes, "Pass 3 of 27 · row 2"; a Custom frame's "Round 3 of 9"; every pass done, a check and "Pattern done".
- **Track:** fills what is left, never under `--margin-track` (64px); the whole groove shows (`--margin-track-height` 8px, `canvas-bg-1`, 1px `switch-off` edge) with the done part filled. Row done flares its spark, wherever it was pressed.
- **Arrows** point the way the rows run on screen, the Table's turn too.
- **Reset progress** asks first and is off until a row is done. **Show row marks** is quiet and named "Hide row marks" while the marks show; while hidden it is filled `accent`, `aria-pressed`, "Show row marks".
- **Short of room,** in order: the counter shortens ("5/30"), the track goes, Back a row's words, Row done's words. Back a row, the two icons and Row done are never dropped. Where even that doesn't fit the sheet, or it is bare, no strip is drawn: a Frame that small is not being woven from. Enter and Shift+Enter work meanwhile.
- **Keyboard:** one Tab stop with roving focus, ←/→.
- **Homepage:** the Welcome cuff and What's inside's demo Frame show the app's own strip. The demo sheet's is the same as here; the cuff's keeps its own paper and rules, has no Reset progress or Show row marks, and leaves Enter to the page.

## Zoom forms

The sheet is drawn at a **scale**, the band's height over 80px, between **0.3 and 1.5**: every px on this card (tools, chips, foot, Move bar, insets, border, corners, ruler numbers) is multiplied by it, so the sheet grows and shrinks with the beads with one layout. There are two forms, **full** and **bare**, and the only switch is the floor.

- **The floor is 0.3 on every device** (a 24px band). At 0.3 the tools are about 8px, the icons 5px and the text 3px, and on touch neighbouring hit areas overlap: accepted by the owner, so that a pinch never changes the layout and no zoom loses the tools. Borders and rules snap to whole device pixels.
- **Full** (band 24px and up): as above. What the Frame's width cannot hold goes by the width rules (tools under **···**, chips and facts leaving, the strip shedding parts), which depend on the Frame's size in beads, never the zoom.
- **Bare** (under 24px): only the **Move bar**, **···** to its right and **Expand the Frame** to its left, at their own sizes (56 × 24 and 24 × 24), not scaled, 4px apart (10px on a coarse pointer). No paper, border, chips, foot, ruler numbers or current-pass mark. They stand above the middle of the Frame's top edge, never over its line or beads; the 4 positions are still kept for keep-out, and a refused press flashes the dashed outline. **···** holds every tool.
- Where a full sheet is too narrow for even the narrowest row, the same three stand so over it.
- After any change to what the chips, facts or strip read (counter, language, names, Technique, size) the fitting forgets the widths it learnt and measures again before the next paint.

## The ··· Frame popover

**···** is always at the band's end, bare too. It opens one popover (`--frame-popover-width` 25rem; the shared popover look) holding everything about this Frame. It always grows from **···**, 4px from it with right edges aligned: under it while 320px or its whole height fits there, else above it where above has more room. It is never taller than the room on that side, so it stays on screen and never covers the Canvas strip; it opens on its first items and scrolls inside, and unfolding a section never changes its side (ticket 1478). Escape or a press outside closes it and focus returns to **···**. The "Open Frame" action of the Frame stays toast opens it too.

1. **Head:** the Frame's name over its Technique and size ("Peyote · 11 × 100"; a Custom frame's shape and count, "Circle · 9 rounds"), `meta` `muted`.
2. **Tools as tiles,** three across (two in a window 380px wide or narrower), each a 20px icon over its word (Mirror, Rotate, Edit, Export, Shelf, Color, Remove in `danger`), `--frame-popover-tile` at least. Named in full by their actions. One Tab stop, arrows along them. A tile closes the popover and does as the band's button does, except **Rotate**, which keeps it open in place until Escape or a press outside (a Rotate that asks about rows done closes it first; where the turn leaves the sheet bare, it reopens at the same place from the lone **···**).
3. **Folded sections** (PanelSections, folded until opened, then kept on the device), each with a summary:
   - **Names:** Frame name and Maker's name as open fields, saved on Enter, on leaving or as the popover closes; Escape puts the name back.
   - **Bead and Technique:** Brand, Type and Size, the Technique as a radio list, then its settings. With rows done the settings are off with their lock line and Reset progress; the Technique asks first; the Bead pickers stay on. A Bead pick closes the popover and asks "Replace bead?".
   - **Size:** Width × Height fields in beads and the four edge steppers named **as the Frame lies on screen** (Top, Bottom, Left, Right), then Estimated size with its Info. A Custom frame shows its shape steppers instead, and a Fringe earring under them the edge steppers of its Width's two ends as they lie on screen (Left, Right; ticket 1460). With rows done they are off, "Rows are marked done. Reset progress to change the size." with Reset progress (MarkedDoneLine).
   - **Row progress:** Reset progress as an icon on the row, folded or open; open: Back a row, Row done, the counter, the track, the Show row marks switch, Reset progress.
   - **Beads needed** (BeadsNeeded card).

## Rotate Frame waits under the pointer

The Frame turns about its middle (ADR 0052, ADR 0079), over `--frame-turn-duration` (150ms, `--ease-standard`; a jump under reduced motion), the band going with it at once; the view does not scroll. So the next press needs no aim:

- A pointer's press on the band's Rotate Frame leaves a **copy** of the button where it was pressed, lifted off the paper at the band's scale on an `elevated` pill (`space-4` padding, 1px `overlay-line`, `radius-lg`, `elevation-3`). A press on it turns the Frame again, by the same action.
- It leaves `--rotate-copy-wait` (200ms) after the pointer leaves, fading over `--rotate-copy-fade` (150ms, `--ease-in`); back over it in time, it stays. On touch it leaves `--rotate-copy-tap-hold` (1.6s) after the last tap.
- Turned back to where the copy stands, the band's own button arrives under it and the copy goes with no fade.
- It has the button's name and Tooltip but no Tab stop or focus and is `aria-hidden`; a press from the keyboard or from **···** leaves no copy. Each turn is announced once.
- The Selection bar's Rotate follows the same rules (ContextBar card).

## Edit Frame: hot corners

- While on, the sheet's outer edge is outlined 1px dashed `accent` at 55%, 3px outside it.
- The eight handles are the Handle card's, in `accent`, on the Frame line (a bracket 3px clear at each corner, a bar against each edge's middle), with its reach. Beside the hot corner the size Tooltip ("42 × 13 ≈ 6.7 × 1.7 cm").
- **On a turned Frame** Edit Frame stays in its place, enabled. Each handle moves the Frame's own edge under it by that edge's step, the opposite edge staying put; sizes are given as seen.
- With a row marked done it is disabled where it stands (`aria-disabled`, focusable), saying "Rows are marked done. Reset progress to change the size." on hover, focus, tap or long press; so is its tile.

## Rulers and the current pass

- The Frame's rulers stand in the left and top bands as seen, at every turn (Rulers card); their color follows Margin color.
- The **current pass** is marked on its number: a `marker` pill 2px round it, the number 700 in `canvas`, on the one ruler that numbers it. The numbers sit below the tool row, so the mark never meets a tool.
- **Row done:** the pill glides to the next number over `duration-base` with `ease-standard`, the numbers crossfading; the tick glides along the Frame's line where both passes have one on the same side. After the last pass pill and tick fade over 150ms (`ease-in`) and Pattern done plays over the Frame, inside the sheet. Reduced motion jumps.
- Where the pass has no number (Rulers off, a Frame turned a quarter, a Ruler step that skips it) the mark is a **tick**: 3px `marker`, rounded, from the middle of the Frame's line in to the beads; left and right for a pass across the screen, top for one down it.
- None on a Custom frame, once every pass is done, or bare.

## Touch

On a coarse pointer every control on the sheet has a 44px hit area centred on its drawn size (at scale 1 and up; it scales with the sheet), and none overlaps another on the band: the tools stand 16px apart, half that before the first, so fewer fit than with a mouse. Strip buttons are 44px tall and as wide as drawn. Bare, the three rise by the part of their hit area below them and 16px more, so a finger on the Frame's first row reaches the bead.

## Expand the Frame

For weaving from the screen: the Frame as large as the screen allows.

- **The button** is the first of the band (bare, left of the Move bar), a button in every form; while expanded it is **Back to the Canvas** (`collapse-frame`). The name changes with the state; no `aria-pressed`. Announced "Frame expanded" and "Back to the Canvas".
- **The expanded Frame is all there is:** nothing of the Canvas (beads, positions, Selection, Mirror Area) or of another Frame is drawn, at any zoom or in any gesture; the rest is bare paper. A Selection off the Frame is let go and a Canvas Mirror Area's bar is not shown. Keep-out rules and drawing on the Frame are as ever; the Selection and Mirror bars are placed in the rows' window.
- The press glides the view over `duration-base` with `ease-standard` (reduced motion jumps).
- **Only Back to the Canvas and Escape leave** (Escape after an open popover, panel, menu or Selection has had it); the view comes back as it was. Fit fits the expanded room; a changed screen size fits again. Not saved: another Project or a reload opens unexpanded; Remove Frame goes back.
- **Moves:** a drag, wheel, trackpad or two-finger pan scrolls the Frame inside its room, stopping at its ends; a way it fits whole doesn't move. Pinch, Ctrl/⌘ + wheel and the zoom buttons zoom in and out, up to twice the fit or 400% where that is more; at rest a way the Frame fits is centred and a way it runs past has no gap at either end. A twist does not turn the Canvas, and Rotate canvas is away.
- **Numbers:** DM Mono at about 40% of the bead's pitch at the fit, 12 to 28px, kept while zooming; every 5th in `body`; every row and column where it fits, else the Ruler step and dots; the current pass on its `marker` pill or tick. Numbers across the rows stay at the window's edge on the paper, over the beads that pass under. No press, hover or stroke on the paper or rails reaches a bead hidden there.
- No **···** or Move bar, no inner border.

Which of three sheets depends on the device.

### With a mouse

- The sheet covers the whole drawing area, `space-4` in from its edges with the sheet's corners and edge. **Facts** in the left rail, **tools** in the right (each `--margin-rail`, 300px; `--margin-rail-compact`, 232px, in a window up to 1500px), the rows' window between, Row progress across the bottom. A rail or band too long scrolls by itself.
- **Bands:** for a Frame wider for its height than the drawing area, or an area under 800px, the facts (three columns, Beads needed's half as wide again) and tools stand along the top, at most 45% of the height; under 600px one under the other, each at most a quarter.
- **Left:** Back to the Canvas (icon alone); the name and "by {maker}" chips; Technique with its settings, Size and Bead, each under its label, as chips. The size chip unfolds the popover's size fields in place, the edge steppers one under another. Beads needed with the Letters switch on its heading's line and its three most-needed colors as rows with Replace (BeadsNeeded card), the rest under "Show all colors (n)". Name and size off leaves Beads needed and Letters. There is no Fold.
- **Right:** "Frame tools", then each tool as a panel row with its words: Mirror (accent while on, "Mirror off"), Rotate Frame, Edit Frame (`ink` while on; off with its reason once a row is done), Export, Add to Shelf, Margin color, a rule, Remove Frame. **Export** unfolds indented rows (ExportPanel card): PNG, PDF, File, the PDF's file name (mono, `muted`, read only), Name on exports, Export settings (quality and chart switches). **Margin color** unfolds its swatch rows and the Name and size switch. Neither is a popover. The save ring, while shown, stands over the rail's top, which leaves it room.
- **Fit:** the whole Frame where that draws a bead 28px or more (26px in a drawing area up to 1500px); else that pitch, never more than the shorter way holds, the rows running on along the longer. It starts at the first row, or with the current pass in the middle once a row is done; a later fit looks where the maker had scrolled.
- **Row progress:** the strip alone across the bottom; it stays at its least rather than go.
- **Keyboard:** left rail, right rail, Row progress; focus goes with Expand the Frame to Back to the Canvas and back.

## Expanded on an iPad

A device led by touch with a drawing area 600px wide or more. The goal is the most pattern on screen: every part is lean and none sits on a part that is full. What differs from the mouse:

- **Back to the Canvas** stands fixed in the sheet's top-left corner (28px drawn, 44px hit), so facts, tools and rails never move for it.
- **A Frame its height binds** (tall) gets two rails in the width it leaves: the **left** (`--margin-rail-tablet`, 250px, so Beads needed's rows with Replace fit, BeadsNeeded card; 16px from the screen's edge, 8px from the pattern) holds the facts and Beads needed; the **right** is the tools as one column of 44px hit areas (28px drawn), top-aligned, 6px from the edge. The Frame runs from the top to Row progress.
- **A Frame its width binds** (wide) gets a **top band** (the corner button, the facts on one line, the tools at the end) and a **bottom band** above Row progress: Beads needed with Letters, six rows with Replace, three across (at most `--margin-band`, 752px, centred), "Show all colors" opening the rest; at most 40% of the height, scrolling.
- **Facts:** the name, Technique and "by {maker}" each with its pencil, the size in beads and the estimated size as plain `muted` text (Edit Frame changes the size), the Bead with its pencil. Each is one line ending in "…", its pencil always in it. On the one-line form the name, maker and Bead give way first, the Technique and sizes stay whole, and a band too narrow even so scrolls along it.
- **Tools** are the band's icon buttons with the band's ids; Export opens the Export panel under its button and Margin color its popover. Nothing unfolds in the rail.
- **Fit:** the whole Frame at any bead size. Zoomed in it grows until it meets the closest part (rail, band, pill or Row progress); where it runs off the screen its line is not drawn, and the numbers follow the beads in view.
- **The Tool pill** (56px thick, ToolPill card) stands against the pattern: centred on its side of the Frame and numbers, 8px off (4px at least from the end of its room). On expand it goes to the free axis (left of a tall Frame, under a wide one, an edge of its own that already frees what binds kept). Moved to a side that costs the pattern room, the fit counts it; rails and bands never move for it. Zoomed past the window it stands at that edge.

With a mouse the pill instead **keeps the Canvas's edge**: four places round the rows' window (shown while it is dragged or its grip hovered), room given only on its side, beside a narrow Frame and between a wide one and Row progress at the bottom. A move holds until Back to the Canvas; the device's own edge is never changed.

## Expanded on a phone

A device led by touch whose window is under 600px on its shorter side, either way up.

- **Nothing but the pattern, the pill and Row progress.** The Canvas strip is hidden until Back to the Canvas. No rails, bands or Move bar; the sheet runs to the screen's edges inside the safe-area insets.
- **Fit:** the whole Frame, centred, as large as both ways allow, at most 26px a bead, with only the rulers and 4px of paper round it. Zoomed past the window the numbers stay at its edges and no button lies over a bead.
- **Corner buttons** (`--margin-phone-gutter`, 44px, icon only, no fill): Back to the Canvas top-left; **Frame tools** (`more`), Undo and Redo top-right (the Canvas strip's own actions). Upright they are a column (···, Undo, Redo) beside the pattern; where that would draw smaller beads than a top row would, a row (Undo, Redo, ···) over it. Zoomed: the row upright, the columns sideways.
- **Tool pill:** full size, horizontal, at the bottom whatever its Canvas edge, not moved, back on its edge after; cut upright as on any phone (ToolPill card), every tool sideways, no recent colors.
- **Row progress:** the strip's controls at 44px, Back a row as its arrow; no settings button. **Upright** a line under the pill, the track a `--margin-phone-track` (4px) groove along its top edge, inset 12px; the counter shortens. **Sideways** one row with the pill at the left; the track is the first to go, then the counter shortens. Back a row and Row done are never dropped.
- **Frame tools sheet** (the ··· button): a bottom sheet upright, at most the screen less `--margin-phone-clear` (53px); sideways a sheet from the right, `--margin-phone-sheet` (360px) wide, full height. `elevated`, `line`, `elevation-3`, over a scrim, entering in `--duration-slow`; a modal dialog that keeps Tab, closed by Close, Escape or a press outside, focus back on ···. It scrolls: the heading "Frame tools" with Close; the facts, a line each with a pencil always visible (name; "by {maker}"; size in beads and cm; Technique and Bead side by side), opening the chips' editors; the tools as the ··· popover's tiles, acting as they do; Beads needed with its total and Letters, three chips in two columns and "Show all colors (n)". Name and size off leaves the tools, Beads needed and Letters.
- The strip's Menu, Project, Rulers, zoom, Fit, Rotate canvas, language and Export are reached after Back to the Canvas (Export also from the sheet). A long pattern across the screen (120 × 14 upright) fits at about 3px a bead and is read zoomed or with the phone turned; turning the pattern on expand was not approved.
