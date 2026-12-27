# MarginSheet

The Frame's keep-out margin drawn as a sheet of drafting paper: its own color and inner border, who the Frame is and its tools in the top band, what weaving reads and Row progress along the foot, and the Frame's rulers. Every Frame carries its own sheet, all of it, and each control on it acts on its own Frame. It replaces the flat margin and the gutter controls of the Frame card: nothing of the Frame is drawn outside its sheet except the size Tooltip.

This card says what the sheet is now. Code comments name earlier rounds (drafting sheet, Calmer sheet, ticket numbers); their history is in git. Design canvases: `../bd-beads-ux/keep-out-margin/` and those linked on tickets 0655, 1168, 1276, 1289 and 1497 in the private docs repo. Copy: `copy/frame.md`.

Every control here is a second trigger or the only trigger of a registry action, with its name, Tooltip, key and disabled reason, and no code path of its own.

## Width

- **4 bead positions on every side**, fixed, not a setting. The keep-out rules of the Frame card apply to them.
- 4 is what the content needs at 100% zoom, where a loom bead is 20px and the band **80px**: the top band holds the inset, the tool row and the column numbers; the bottom band the two-row foot (24px facts over the 26px strip, 12px up), clear of the Frame's line; the left band the row numbers, 38px off the beads while row marks show so the needle fits between (ticket 1512). Three beads cannot hold it; five or more is empty paper.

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

Bottom-left as seen, at every Canvas turn and for a turned Frame, upright (during a two-finger twist it leans with the Canvas until the next quarter turn), 14px in from the sides and 12px up, straight on the paper: no fill, rules or dividers. 12px apart: the **size** in beads ("40 × 11"), "·", the **estimated size** (`muted`), the **Bead** chip, the **color legend**, **Letters** and **Color counts** with their switches; then **Row progress** filling the rest.

- **One line or two:** one line where the facts, whole, and the strip with its track fit; else the facts stand over the strip (4px; 8px on touch).
- **Short of room** the facts give up the cm first, then the size in beads, then the Bead chip, then Color counts, then Letters, the legend last. The Bead's label ends in an ellipsis, down to its first word, before a fact leaves.
- **Color counts** (ticket 1517; BeadBoard card) is the Frame's setting too, on by default; off and disabled while row marks are hidden.
- **Bead order** (approved 2026-12-26, not yet in the app; ticket 1518; BeadBoard card): one more switch, after Color counts. Short of room it leaves after the Bead chip, before Color counts.
- **Bead chip:** opens a popover (`--margin-bead-popover`) headed by the Bead's name, with Brand, Type and Size; a pick asks "Replace bead?". Its name and Tooltip keep the label whole.
- **Legend:** one 14px disc per Palette color in the Frame, in the Palette's order, holding its Swatch letter (white on dark beads, `ink` on light), "?" for a color with none; 8 at most, then "+n". Beads needed holds the counts.
- **Letters** is the Frame's setting, saved with the Project: the beads carry their letters, as PNG and PDF do, each upright on screen however anything is turned.
- **Fold** hides the other chips and the facts, the name and Row progress staying; kept for the session, for every Frame. **Name and size on the margin** (on by default, remembered on the device) hides the name too.

## Row progress strip

The one place Row progress is kept (the editor has no Progress bar): each Frame's strip holds its own. Left to right, 8px apart, `--margin-strip` (26px) tall: **Back a row** (quiet `text` button, `body`), the **counter** (`control`), the **track**, **Reset progress** and **Show row marks** (icon buttons), **Row done** (primary, the only filled button). Buttons are `--margin-done-compact` (24px) with `--margin-border-radius` corners, squarish as the chips. There is no settings button.

- **Counter:** "Row 5 of 30", the number its ruler shows; peyote counts rows as on paper, "Rows 1&2 of 28" then "Row 9 of 28", and a Drop the rows woven together, "Rows 5&6 of 12" or "Rows 7–9 of 12" (ticket 1508); a Custom frame's "Round 3 of 9"; every pass done, a check and "Pattern done".
- **Track:** fills what is left, never under `--margin-track` (64px); the whole groove shows (`--margin-track-height` 8px, `canvas-bg-1`, 1px `switch-off` edge) with the done part filled. Row done flares its spark, wherever it was pressed.
- **Arrows** point the way the rows run on screen, the Table's turn too. Brick stitch started at its widest row (ticket 1507) points them the other way once Row done leads to the rows under it.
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
   - **Bead and Technique:** Brand, Type and Size, the Technique as a radio list (a Fringe earring's without Peyote, as is the Technique chip's, unless it was saved in peyote, ticket 1511), then its settings. With rows done the settings are off with their lock line and Reset progress; the Technique asks first; the Bead pickers stay on. A Bead pick closes the popover and asks "Replace bead?".
   - **Size:** Width × Height fields in beads and the four edge steppers named **as the Frame lies on screen** (Top, Bottom, Left, Right), then Estimated size with its Info. A Custom frame shows its shape steppers instead, and a Fringe earring under them the edge steppers of its Width's two ends as they lie on screen (Left, Right; ticket 1460). With rows done they are off, "Rows are marked done. Reset progress to change the size." with Reset progress (MarkedDoneLine).
   - **Row progress:** Reset progress as an icon on the row, folded or open; open: Back a row, Row done, the counter, the track, the Show row marks switch, the Color counts switch, Reset progress. Approved 2026-12-26, not yet in the app (ticket 1518): the Bead order switch under Color counts (BeadBoard card).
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
- The **current pass** is marked on its number: a `marker` pill 2px round it, the number 700 in `canvas`, on the one ruler that numbers it. The numbers sit below the tool row, so the mark never meets a tool. On peyote the pill is on one row of the line's two (Rulers card, ticket 1508).
- **Row done:** the pill glides to the next number over `duration-base` with `ease-standard`, the numbers crossfading; the tick glides along the Frame's line where both passes have one on the same side. After the last pass pill and tick fade over 150ms (`ease-in`) and Pattern done plays over the Frame, inside the sheet. Reduced motion jumps.
- Where the pass has no number (Rulers off, a Frame turned a quarter, a Ruler step that skips it) the mark is a **tick**: 3px `marker`, rounded, from the middle of the Frame's line in to the beads; left and right for a pass across the screen, top for one down it.
- None on a Custom frame, once every pass is done, or bare.

## Touch

On a coarse pointer every control on the sheet has a 44px hit area centred on its drawn size (at scale 1 and up; it scales with the sheet), and none overlaps another on the band: the tools stand 16px apart, half that before the first, so fewer fit than with a mouse. Strip buttons are 44px tall and as wide as drawn. Bare, the three rise by the part of their hit area below them and 16px more, so a finger on the Frame's first row reaches the bead.

## Expand the Frame

**Approved 2026-12-26.** In the app at every width: the top line (ticket 1498), Beads needed (tickets 1499, 1505), the centred Frame, its fit and moves and the Tool pill (ticket 1500), and the phone (ticket 1501).

For weaving from the screen: the Frame at a size that reads, in the middle of the sheet. One layout at every width, with a mouse or on touch, in three forms: a wide Frame, a long Frame and a phone.

- **The button** is the first of the band (bare, left of the Move bar), a button in every form; while expanded it is **Back to the Canvas** (`collapse-frame`). The name changes with the state; no `aria-pressed`. Announced "Frame expanded" and "Back to the Canvas".
- **The expanded Frame is all there is:** nothing of the Canvas (beads, positions, Selection, Mirror Area) or of another Frame is drawn, at any zoom or in any gesture; the rest is bare paper. A Selection off the Frame is let go and a Canvas Mirror Area's bar is not shown. Keep-out rules and drawing on the Frame are as ever; the Selection and Mirror bars are placed in the Frame's room.
- **The sheet** covers the whole drawing area, `space-4` in from its edges with the sheet's corners and edge. It has no **···**, Move bar or inner border.
- The press glides the view over `duration-base` with `ease-standard` (reduced motion jumps).
- **Only Back to the Canvas and Escape leave** (Escape after an open popover, panel, menu or Selection has had it); the view comes back as it was. A changed screen size fits again. Not saved: another Project or a reload opens unexpanded; Remove Frame goes back.

### The top line

One row: Back to the Canvas fixed in the corner (the icon alone), the facts as one sentence, the tools at the right end. Under 960px wide the facts take a second row. On touch each part's box is its 44px hit area, so none overlap.

- **Facts,** no chip fills, 6px apart: the **name** (`--margin-roomy-name`, `ink`), **"by {maker}"** (12px more after it), the **Technique** and its settings ("Peyote, 1-drop"), "·", the **size** in beads, the **estimated size**, "·", the **Bead**. All but the name are `type-small` `muted`. There is one pencil (12px), after the Bead.
- **Each part is its own button** and opens the editor its chip opens today (The chips), in a popover under it; hover turns its words `ink` and underlines them (`field-line`, 0.25em off). "Name this Frame" and "Your name" stand where one is empty.
- **Size:** with a mouse it opens the size fields; on touch it is plain text (Edit Frame changes the size). The estimated size is always plain text, and is left out at 1200px wide and under.
- **Short of room** the name and maker end in "…" first (3.5rem at least), then the Bead, its pencil kept. The Technique and sizes stay whole; a line too narrow even so scrolls along.
- **Tools** are the band's icon buttons, with the band's ids and Tooltips: Mirror the whole Frame (`accent` while on, "Mirror off"), Rotate Frame, Edit Frame (`ink` while on; off with its reason once a row is done), Export, Add to Shelf, Margin color, a rule, Remove Frame. Mirror, Rotate and Edit show on the Frames the band shows them on. **Export** opens the Export panel and **Margin color** its popover, each under its button; nothing unfolds in place.
- **The save ring,** while shown, stands at the sheet's top-right. The top line leaves it room: the tools end left of it.
- **Name and size off** takes the facts away: Back to the Canvas, the tools, Beads needed and its switches stay. There is no Fold.

### Wide and long Frames

A Frame is **wide** where it is wider for its height than the sheet's room, else **long**. It is the Frame that is centred, not the group it makes with its numbers, the Tool pill or the table.

**Beads needed** is the shared table with every color, under a heading with Letters and Color counts (BeadsNeeded card, On the expanded sheet). Approved 2026-12-26, not yet in the app (ticket 1518): Bead order beside them there.

- **A wide Frame** is centred top to bottom in the room between the top line and Row progress. The Tool pill stands under it and the table 24px under the pill, across the sheet. What doesn't fit scrolls in the table. Where the middle would leave less height than the Frame takes at the reading size, the Frame stands higher, as far as the top line, rather than smaller (ticket 1505).
- **A long Frame** is centred side to side and is as tall as the room. The Tool pill stands upright on its left, 8px off. The table is one column at the sheet's right edge, under the tools: at least 16rem, growing left as far as the first tool's icon where the Frame leaves the room.
- **Under 960px** a long Frame's table goes under it, at most 40% of the height.

### The Tool pill

The pill (56px thick, ToolPill card) goes to the free side whatever its Canvas edge, and stands against the Frame and its numbers: under a wide one, left of a long one, centred on that side, 8px off (4px at least from the end of its room). It can still be moved: four places round the Frame show while it is dragged or its grip hovered. Moved to a side that costs the Frame room, the fit counts it; the top line and the table never move for it. Zoomed past the window it stands at that edge. A move holds until Back to the Canvas; the device's own edge is never changed.

### Fit and moves

- **Fit:** the whole Frame where that draws a bead **12px or more on touch, 26px with a mouse**. Else the Frame opens at a **reading size, 26px on touch, 28px with a mouse**, never more than its short way holds, with the current pass in view (in the middle once a row is done), and runs on along its long way. A later fit looks where the maker had scrolled.
- **Moves:** a drag, wheel, trackpad or two-finger pan scrolls the Frame inside its room, stopping at its ends; a way it fits whole doesn't move. Pinch, Ctrl/⌘ + wheel and the zoom buttons zoom: out as far as the whole Frame, in up to twice the fit or 400% where that is more. The strip's **Fit** goes back to how the Frame opened. At rest a way the Frame fits is centred and a way it runs past has no gap at either end. A twist does not turn the Canvas, and Rotate canvas is away.
- **Zoomed in** the Frame grows until it meets the closest part (top line, table, pill or Row progress). Where it runs off its room its line is not drawn, and the numbers follow the beads in view.
- **Numbers:** DM Mono at about 40% of the bead's pitch at the fit, 12 to 28px, kept while zooming; every 5th in `body`; every row and column where it fits, else the Ruler step and dots; the current pass on its `marker` pill or tick. Numbers across the rows stay at the window's edge on the paper, over the beads that pass under. No press, hover or stroke on the paper reaches a bead hidden there.
- **Row progress:** the strip alone across the bottom; it stays at its least rather than go.
- **Keyboard:** Back to the Canvas, the facts, the tools, Beads needed, then Row progress; focus goes with Expand the Frame to Back to the Canvas and back.

### Expanded on a phone

A device led by touch whose window is under 600px on its shorter side, either way up. The same layout with less on it:

- **The Canvas strip is hidden** until Back to the Canvas. No Move bar; the sheet runs to the screen's edges inside the safe-area insets.
- **Top row** (`--margin-phone-gutter`, 44px, icon only, no fill): Back to the Canvas, the name as plain text (`control`, ending in "…"; none while empty or with Name and size off), then Undo, Redo and **Frame tools** (`more`), the first two the Canvas strip's own actions.
- **The Frame** is centred in the room, with only the rulers and 4px of paper round it. It fits as above, a whole Frame at most 26px a bead. Run past the window, the numbers stay at its edges and no button lies over a bead.
- **Beads needed** is one line of discs and counts that scrolls along, over the Tool pill, for a wide and a long Frame alike: the 20px swatch with its Swatch letter and the count (`meta`), 6px apart and 16px between colors, `touch-target` tall, its height kept while the Frame has no bead. A press on a color opens the Frame tools sheet scrolled to Beads needed, which takes the focus; closed, the focus goes back to that color. The line is one Tab stop, ←/→ along it.
- **Tool pill:** full size, horizontal, at the bottom whatever its Canvas edge, not moved, back on its edge after; cut upright as on any phone (ToolPill card), every tool sideways, no recent colors.
- **Row progress:** the strip's controls at 44px, Back a row as its arrow; no settings button. **Upright** a line under the pill, the track a `--margin-phone-track` (4px) groove along its top edge, inset 12px; the counter shortens. Back a row and Row done are never dropped.
- **On its side** (not drawn) the pill and Row progress keep one row, the pill at the left; the track is the first to go, then the counter shortens. The corner buttons keep their places too: Back to the Canvas top-left; ···, Undo and Redo in a column at the right, or in a row over the Frame, with the name, where that draws bigger beads. The fit is the one above, and the legend line stands over the pill's row.
- **Frame tools sheet** (the ··· button): a bottom sheet upright, at most the screen less `--margin-phone-clear` (53px); sideways a sheet from the right, `--margin-phone-sheet` (360px) wide, full height. `elevated`, `line`, `elevation-3`, over a scrim, entering in `--duration-slow`; a modal dialog that keeps Tab, closed by Close, Escape or a press outside, focus back on what opened it. It scrolls: the heading "Frame tools" with Close; the facts, a line each with a pencil always visible (name; "by {maker}"; size in beads and cm; Technique and Bead side by side), opening the chips' editors; the tools as the ··· popover's tiles, acting as they do; Beads needed with Letters and every color in the shared table (BeadsTable card). Name and size off leaves the tools, Beads needed and Letters.
- The strip's Menu, Project, Rulers, zoom, Fit, Rotate canvas, language and Export are reached after Back to the Canvas (Export also from the sheet). A long pattern across the screen (120 × 14 upright) opens at the reading size and runs on; turning the pattern on expand was not approved.
