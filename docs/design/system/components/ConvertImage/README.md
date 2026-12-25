# ConvertImage

The Convert image page: an App page (ADR 0085, ADR 0086) in the canvas box where a picture becomes a new Project, or beads on the open one, in six steps (spec 0645, ADR 0010; tickets 1350 to 1356). This card says what the page is now. Code comments name earlier rounds (DS-1 to DS-4, D1 to D3, ticket numbers); their history is in git.

Signed off in local design canvases: `../bd-beads-ux/converter-stepped-shell/` (the panel 1A, the footer 2C, the phone sheet 3C), `converter-grid-step/` (step 3) and `converter-colors-background/` (steps 4 to 6). Drawn on an iPad in landscape and a phone, dark, English: the other sizes, themes and languages follow the rules here. Copy: `copy/convert.md`. Related cards: StepFooter, FoundColorRow, BeadColors, Handle, Loading, ValueSlider, CanvasStrip, ReferenceImage.

## The page

- **A page of the canvas box**, at every size: the Canvas strip on top (Menu kept, Language at its right end, a Close × in place of Project, none of the editor's tools, zoom or Export: CanvasStrip card) and under it the stage (the picture or the beads) at the left, the current step's **panel** at the right and the **step footer** across both. The editor's side panels are hidden, and the editor stays as it was beneath.
- **Steps, in this order:** 1 **Picture** · 2 **Crop** · 3 **Grid** · 4 **Background** · 5 **Colors** · 6 **Color by color**. Before a picture only step 1 can be reached; once one is read every step can, from the footer. Step 1 moves on to step 2 by itself when a picture lands. Going forward runs on defaults, so Next to the end and Convert works without setting anything.
- **Going back** and changing something re-converts on the next step that shows beads; nothing is confirmed. Downstream work that still applies is kept: the Background tool's marks replay, and a replaced or left-out color stays if its found color still exists, and is dropped quietly if not.
- **Nothing is converted before step 4.** Steps 1 to 3 show the picture; steps 4 to 6 show the beads, always in the light look (as the Project will print), in the Bead's own cell. Coming back to step 4 with nothing changed converts nothing. While the colors are being reduced (off the main thread), the Loading card's line "Converting the picture" stands over the beads.
- **Opens from** New Project's Convert image, the Menu's Convert image row, a picture dropped or pasted on the editor (with the picture set), and the reference image's All settings (From the reference image).

## Layouts

Chosen from the page's own size on every resize and turn (a square page is landscape):

| Layout | Page | What differs |
|---|---|---|
| Desktop | landscape, 1024 wide or more | the panel `--convert-column-width` (344) |
| Side | landscape under 1024 (a phone on its side) | the panel at the right; the page keeps clear of the left safe-area inset; the beads fit close |
| Tablet | portrait, 600 or more | the panel at the right; the floating bar's tools keep their words |
| Phone | portrait under 600 | the panel is a sheet under the picture; the footer is two rows |

The panel is `--convert-column-width-narrow` (328) in a window under 1200 wide. Nothing sits under the notch or the home bar: the page needs `viewport-fit=cover`, and the step footer pads its foot by `env(safe-area-inset-bottom)`.

## The panel

`canvas`, a 1px `panel-rule` edge on its left. It holds only the current step's settings; a step's main settings never sit in a popover off it. Three bands:

- **Head, pinned:** "2 · Crop" in `type-title` `ink` and under it, 2 apart, the step's one line (the same string as its footer chip's Tooltip) in `type-meta` `muted`. Padding 16 20 12, a 1px `line-soft` rule under it.
- **Settings, scrolling:** sections padded 16 20, gap 8, parted by a `line-soft` rule inset 20, each with a lowercase `type-label` `muted` label. Numbers are Steppers (`− input +`, AppStepper); the converter's only slider is step 4's How much to take.
- **Result line, pinned at the foot:** padding 14 20 20, a 1px `line-soft` rule over it, `type-meta` `body` with the numbers in `ink` 500; a long file name wraps, never cut.
  - Steps 1 and 2: "fox-photo.jpg · 1536×1536 px" (the picture's own size); "No picture yet" before a picture, "reading the picture" while one is read.
  - Step 3: "60 × 74 beads · 7.8 × 11.8 cm": beads × the Bead's size as laid; a peyote or brick stitch half-bead is not added.
  - Steps 4 to 6: "64×64 beads · 12 colors"; step 6 adds "beads needed {count} · ≈ {grams}" (the count alone for a Bead with no weight), with the weight's Info button after it (ticket 1492; BeadsNeeded card), counting the beads the Project will hold: no removed background, no color left out.
  - A screen reader hears it once, 600ms after the last change (`role="status"`; the visible lines are hidden from it).

A refused file, with a picture already set, shows its error Message (`danger`) under the head.

**On a phone** the panel is a sheet above the footer, under the picture: `canvas`, a `panel-rule` edge on top, `radius-lg` top corners. Its head is a button the height of `field-height-phone` holding "2 · Crop" in `type-title` and a chevron (`aria-expanded`). Open (every step starts open) it is as tall as its settings, at most `--convert-sheet-max` (60%) of the room between the strip and the footer, and scrolls inside past that; folded it is the bar alone and the picture takes the room.

## The step footer

The StepFooter card. **Back** and **Next** on every step; on step 6 Next is **Convert**, the one name for both ways in, with where the beads go beside it: "new Project · {name}" or "adds to · {Project}" (from the reference image). Convert is off while a picture is read or the colors are being reduced. Before a picture Next is off, with "Add a picture first." written beside it.

## The stage

On `box`. With no picture it is the drop zone; on the Crop step, the crop stage (step 2); otherwise the picture (steps 1 to 3) or the beads (steps 4 to 6), fitted with room round them so the floating bar never covers them at Fit:

| Layout | Above · sides · below |
|---|---|
| Desktop | `--convert-fit-top` (72) · `--convert-fit-side` (40; `--convert-compare-side`, 24, in each half of Compare) · `--convert-fit-bottom` (90; `-touch`, 96, on a coarse pointer) |
| Phone | `--convert-fit-phone` (16) · 16 · `--convert-fit-bottom-phone` (64) |
| Side | `space-12` · 16 · 64 |
| Tablet | `--convert-fit-tablet` (24) · 24 · `--convert-fit-bottom-tablet` (76) |

The beads are the Crop’s alone (ticket 1359): no bead is laid round it, in Compare’s picture half too. A bead on the Crop’s edge may still read up to half a bead past it.

- **Drawing:** the Project renderer's board look; the empty position of a left-out color is drawn as the Canvas draws one. Past 150 000 beads, or with beads under 5 device px, a large block is drawn in the draft look (one flat pixel a bead).
- **Speed at the 1280 × 720 cap** (timed in WebKit on an Apple silicon Mac at 2×): converting about 0.6s, a change on steps 5 and 6 about 0.35s, the grid under 0.1s, a move of How much to take under 50ms, a hover 10 to 35ms (the first 80 to 100ms). Keep it so: in Safari a fill per bead stalls, and the rim's rects are filled one at a time, as one path took up to 6.5s.
- **Zoom** is the view only: steps of 1×, 1.5×, 2×, 3×, 4×, 6× and 8× the fit; Ctrl/⌘ + plus, minus and 0 (the registry's zoom actions; the canvas beneath is never zoomed), Ctrl/⌘ + wheel and pinch. While zoomed past Fit a mouse's drag pans (a finger scrolls) and the **zoom chip** shows (zoom out, the level, zoom in, Fit; zoom in off at the top with its reason): in the floating bar on Desktop, on the other layouts a box of its own at the right, 8 above the bar. No zoom while cropping.
- **The floating bar** is centred over the stage's bottom edge, `--convert-tools-lift` (18) above it (`--convert-tools-lift-phone`, 10, on Phone and Side; `space-16` on Tablet): `elevated`, 1px `line` (`line-strong` in dark), `radius-lg`, `elevation-3`, padding 4, 1 × 20 `line` dividers. It holds **Turn 90°** and **Flip left to right** (`rotate` and `flip`, icon only, ticket 1361) and a divider, then the step's tool (**Background** on step 4, **Leave a color out** on step 6), a divider, and **Compare**. Each is the registry's action, with no code path of its own. On steps 1 to 3 Compare shows but is off, "Beads come in step 4." A tool is off on arriving at a step and goes off when the step is left; Escape turns it off first. A tool that is on rings the bead under the pointer (2px `ink` with a 2px `canvas` halo). Under 1024 wide or in portrait the tools are icon only, `--convert-narrow-tool-width` (40) × `--control-height`, except on Tablet. The bar wraps rather than cut a tool.
- **Chips** over the stage (`canvas`, 1px `line`, pill, `meta`, `--convert-chip-height` 30, `-touch` 32, `elevation-3`; dark `line-strong`, no shadow), centred 14 below the top (8 off Desktop): with Leave a color out on, "tap a color to leave it out, tap it again to put it back" (it may wrap); Compare's names, below.

### Compare

Compares the beads with the picture as cropped and turned. One action (`useConvertCompare`) with several triggers: a press (pointer, Enter, Space, a screen reader's click) toggles and stays; a press held 300ms shows the picture in the beads' place until let go ("picture · let go to see the beads") and does not toggle. Enter and Space toggle on release, so a held key is a hold too. Under a finger that holds, a 44 disc in `accent` at 18%.

- **From 1024 wide in landscape** it is a toggle (selected, `aria-pressed`): two equal halves with a 1px `line` between, the picture left and the beads right, at one scale and one zoom, with "picture" and "beads" chips; scrolling or dragging either pans both.
- **Under 1024 or in portrait** it is a SegmentedControl "Show" with **Beads** | **Picture** (icons and words): a tap switches and stays (chip "picture"), holding Picture shows it only until let go. Crossing 1024 drops Compare.
- The picture's side is the picture as the beads are read from it (turned, flipped, the part kept); once step 4 is left, the found background is cut out of it so `box` shows through.
- Names: with the halves, the beads' canvas is "The picture and the beads side by side: …" and the picture's canvas is hidden from readers; the picture alone is "The picture as it becomes beads". Else "Preview: {size}, {colors}".

### Drop, paste, and dropping over the page or the app

- **No picture:** a zone inset 24 (16 under 1024 or in portrait), 1.5px dashed `line-strong`, `radius-lg`, scrolling where the browser's text makes it taller than the stage. The `image` icon; "Drop a picture here" (on touch "Your picture shows here") with the Beta chip and an Info button "What pictures work"; "or paste one with ⌘V" (Ctrl+V off Apple devices; on touch "Choose a file, paste or take a photo"); **Choose file** (the one primary), **Paste** and, on touch, **Take photo** (both secondary), `field-height`, wrapping rather than cutting a label.
- The Info says what works ("A drawing, a logo, pixel art or a photo of one thing on a plain ground works best.") and the limits: PNG, JPEG, GIF or WebP, up to 50 MB. A picture over 16 megapixels is read smaller, not refused, and keeps its own size in words.
- A slow picture (after 300ms) shows the Loading card's three beads, "Reading the picture" and "{file} · {mb} MB".
- Ctrl/⌘+V works anywhere on the page; Paste with nothing to paste says nothing.
- **Errors** (HEIC, SVG, wrong format, too big, too many pixels, unreadable) follow writing.md's Error pattern in an inline Message (`danger`, warning icon, `role="alert"`), at most `--convert-message-width` (440). A picture already set stays.
- **A picture dragged over the page:** a 2px dashed `accent-strong` edge inset 12 on `surface` at 92%, the icon, "Drop to use this picture" and the limits. A `.openbeads` file is Import file's, not a picture.
- **A picture dragged over the app** (page closed): the scrim and a centred card (`--picture-drop-width`, `--picture-drop-height`, 400 × 220) in the same look, "Drop to convert image". Dropping opens the page with the picture set.
- **A new picture** (Replace, drop, paste) starts its own Grid width, Free grid height off, and grid place, the whole picture uncropped, the found background's start and no Background marks; the Bead, the Technique, where the colors come from, the Finishes and the number of colors stay.

## Step 1, Picture

"Choose, paste or take the picture to turn into beads." With no picture the panel says only "Nothing to set until a picture is in." With one, the stage shows it and the panel has **picture**: the label with the file name under it (`control`, one line, cut in the middle when long, whole in its Tooltip), then "800×977 px" (never broken) and **Replace** (a menu: Choose file, Paste, and Take photo on touch).

## Step 2, Crop

"Choose the part of the picture to turn into beads." The panel: **picture** as on step 1; Turn 90° and Flip are on the floating bar. Focus goes to Replace when a picture has just landed.

The stage shows the picture whole, with the room the beads have at Fit, and the crop's eight handles (Handle card) in `accent-2`, a `--convert-crop-line` (1.5) `ink` line with a `--convert-crop-halo` (4) `canvas` halo, and the picture outside at `--convert-crop-dim`.

- A crop is a part of the picture in its pixels, never a part of the beads. A handle drags its edge or corner freely (not snapped), in whole picture pixels, at least 8 a side and on the picture; a focused handle moves one bead at the size on show per arrow, ten with Shift. Corner handles stand above edge ones; under a finger the held corner's disc is `--handle-reach-touch` in radius. The Reference image's crop shares the rule.
- While something is trimmed, a drag inside the crop moves it whole, its size kept, in whole picture pixels, stopping at the picture's edges (cursor `move`, `grabbing` while held; ticket 1382).
- While something is trimmed, **Keep all** stands over the picture (a chip `--convert-kept-chip-height` 36, `-touch` 40, the button `--convert-keep-all-height` 28) and puts the handles back round the whole. There is no Done: leaving the step keeps the crop and converts that part as if the picture had opened cropped. An unchanged crop converts nothing.
- Turn and Flip carry the crop and the Background tool's marks with the picture, and the grid's placed bead moves with it (the Grid width the Grid step has shown stays, a free cell's width and height swapping on a turn; before that step the turned part opens at its own). The crop is never remembered.

## Step 3, Grid

"Choose the bead, the technique and how big the grid is." The picture as cropped, **not converted**, with a grid laid over it: the person sets how big one bead is on the picture and reads how many beads that makes, which part of the picture each takes its color from, and the size in cm.

**The panel**, two sections:

1. **bead and technique:** the New Project form's own pickers (Technique with Drop for peyote and brick stitch, then Brand · Type · Size in one row), then **Turn the grid 90°** (field-height, `rotate`). Bead first, so the cell has its final shape before it is lined up.
2. **size** (with an Info "How to set the grid"): **Grid width**, a Stepper in picture pixels to a tenth (±0.1, Shift ±1, typing allowed, "px" after; Info "The width of one bead on the picture, in its pixels: from the middle of the gap before it to the middle of the gap after it."), **Grid height** under it and **Free grid height** (Free grid height, below), and **Width** in "beads across", linked: Width = the crop's width ÷ Grid width, less the half bead a stagger running across adds (brick stitch at any Drop, peyote turned 90°: N beads take N + ½, so a picture cropped tight to N such beads gets N; ticket 1384). The cm shown leaves that half bead out. No Height in beads to set: the rows are those the picture covers. Then **Show the whole grid** / **Back to one bead** (field-height, `grid`).

- **The cell** is as high as the Bead's proportions in the Technique make it (Delica 11/0: 1.3 : 1.6 in loom and peyote, 1.6 : 1.3 in brick stitch; a Cube is square), unless Free grid height is on. Zoom never changes the Grid width. A pill on the picture's bottom-left reads "grid width · 12.4 px", or "grid 12.4 × 10.1 px" with a free height (`canvas`, `meta-small` `muted`).
- **Limits:** at most **1280 × 720 beads** (long side 1280, short side 720, whichever way the picture lies), at least 1 bead on the short side (a picture on its own still opens with at least 8; from a reference image the Canvas sets the size, ticket 1364). At a limit the button turns `faint` and the reason is written under its Stepper: "The most is 1280 × 720 beads.", "The least is 1 bead on the short side.", and under Width "The most is 1280 beads across." / "The least is 1 bead across." where those are the limit.
- **Opening size:** about 60 beads across (a small piece a beginner would start with); for flat art and pixel art a whole n × n pixel block per bead where one gives within a fifth of 60, and a picture narrower than 60 px one bead a pixel. A Grid width the person set stays through a new crop, held to the ends; a new picture starts again.
- **Pixel art** stays exact where the Grid width is a whole n on a square Bead: no marks, no special mode.
- **Which cells become beads:** every cell whose centre falls on the picture. The grid is drawn 3 cells past the picture on every side, only for lining up.
- **Turn the grid 90°:** the beads lie the other way across the picture (the cell's sides swap, peyote's shifted columns become rows, brick stitch's rows columns). The picture doesn't move and Grid width stays the cell's width as seen; with a free height the cell's width and height swap. The Project made has its Frame turned a quarter.

**The grid's look is the editor's tiles** (BeadBoard card, Tonal tiles): 0.5px in from the cell, so a 1px gap shows, with the Bead's corner and the stagger; the gap is the grid, no line is drawn. Cells off the picture are filled with the tile color over `canvas`; cells on it are unfilled, their gap `ink` at `--convert-grid-gap-alpha` (90%) with a `--convert-grid-edge` (1.5px) `canvas` edge each side at `--convert-grid-edge-alpha` (70%), so it reads on cream and on near-black. Widths are screen px at every zoom. With a bead under 5 screen px on its shorter side the grid is drawn in blocks of 8 × 8, staggered by half a block as the beads are.

**One bead first, then the whole grid:**

1. The step opens with one cell, the one at the picture's middle: a `--convert-grid-cell-line` (2px) `accent-2` outline with the Handle card's four corner brackets (corners only: the height follows the Bead unless Free grid height is on, when a corner sets both). Drag the cell onto a real bead of the picture (cursor `move`) and size it by a corner, the opposite corner staying put, or by the Steppers. Arrows move it one picture pixel, Shift ten; on a focused corner they size it by tenths, outward bigger. A corner's reach is never more than a third of the cell (Handle card).
2. **The loupe** opens in the stage's margin beside the picture, fixed there, for the whole one-bead phase (The loupe, below; placed as ticket 1380 has it).
3. **Show the whole grid** draws every cell from the one placed, so drift at the far edge shows. A drag anywhere on the picture then moves the grid (under one cell; arrows as above), cursor `grab`. Back to one bead returns to the cell where it was.

Next works from either phase; coming back shows it as left. A new crop resets the grid's place.

## Step 4, Background

"Leave the background out, or keep it." There is no switch: the step is the choice. On arriving the beads are converted and the background found.

**The panel:**

- **background:** **How much to take** (ValueSlider, 0 to 40, ends "only the background" and "more colors", an Info saying how far a color may be from the background's and still be taken), then "found · {n}% of the picture". It opens at 10 for a photo and at **0 for flat art and pixel art** (the found line reads 0%). There is no Keep button: 0 keeps everything. A turn or a flip keeps the value; a new picture starts again.
- **background tool:** "tap or drag over beads to keep them or take them away", Undo, Redo and, once the tool has made a step, **Start over**.

**A found bead is not drawn:** its position is the bare board (`canvas`, the tiles' gap kept), no mark, cross or hatch, so the subject stands alone as it will be woven and a removed bead never reads as a color. While the slider is held, the beads its move has added are drawn in `accent-2` at `--convert-found-fresh` (75%).

**The Background tool** (on the floating bar; crosshair cursor, a touch drag draws rather than scrolls): a press on a found bead **keeps** the patch there, on a kept bead makes it **background**, and a drag does the same for every bead it crosses, as one step. A patch is contiguous and within twice How much to take of the tapped bead's color (at 0, as wide as at 10); a place with no color takes none. Marks are kept in picture pixels and replay after any re-convert. Undo and Redo walk the slider's changes (one drag, one step) and the tool's steps; Start over takes back the tool's steps only, as one step. There are no keyboard shortcuts for them.

**Leaving the step removes what was found:** those positions are empty in the Project and stay bare board on the beads, and the colors are counted from what is left, so the background does not spend the color count. While on the step the colors are counted from the whole picture, so the slider converts nothing.

**Finding:** from the picture's edges inward, on the Frame's beads by their sampled colors. The colors touching the edge are grouped into families (within 0.07 in OKLab); a family under 2% of the border is the subject touching the edge, and so is one whose share of the picture's middle third is over 1.5× its share of the border; at most 16 families. The fill takes a bead within How much to take (in hundredths of ΔEOK) of a family, as far as it joins the edge, passing through places with no color.

## Step 5, Colors

"Choose how many colors, and from which beads." One section, **beads and colors**, three rows with the label at the left and its control at the right: one component (`BeadsFinishColors`), shared with the reference image's Convert to beads popover.

1. **Beads from** (with an Info saying what the choice does and whether a catalog's colors are approximate or read from the maker's photographs or sample cards): "Picture's own" (the list item "The picture's own colors (not beads)") or a Color catalog, the list read from the app's config, each named with the size its codes are taken in and its count. It opens on the Bead's catalog, or on Picture's own for a Bead with none, or on the device's last choice; a catalog is offered whatever the Bead is. Under it, with a catalog, "{n} bead colors in size {size}". A long name wraps, never cut; the list is at most `--convert-source-list-width` (288).
2. **Finish**, always on: every Finish starts ticked and the value reads **All**; else the ticked names (in the language's own separator), cut with an ellipsis past `--convert-finish-value-width`. It opens the Palette popover's own Finish filter (check lines with live counts, Clear filters; `--convert-finish-list-width`, 232). Unticking the last one, or ticking all, is All. Under Picture's own it still opens, its first line "The picture's own colors have no Finish.", and changes nothing until a catalog is chosen. Only one of the two lists is open at a time.
3. **Colors:** a Stepper (1 to every color the picture's beads sample, at most 256; "Fewer colors", "More colors"), 12 at first or all where fewer; an Info "Each color is a bead to buy. Max {n}: …" (under Picture's own, "Each color is one bead color. …"). On touch each control of the three rows has a `touch-target` hit area. When fewer come out than asked, "12 → 7" beside it (heard "12 asked · 7 found"; under the Stepper on a narrow panel) and the reason under it: "9 colors (only 9 codes left)" where the Finishes leave too few codes, else "7 colors (all this picture gives in Miyuki Delica 11/0)"; none under Picture's own.

**Matching:** each bead is the color most of its area has; the picture is reduced to the count asked, then matched. A catalog's codes are those made in the Bead's size, else its 11/0, discontinued ones left out. A measured code (color read from the maker's photograph or card) within 0.06 in OKLab of the color sought wins over a nearer generated one. No color is joined for being used by few beads, and no bead is changed after the match (no clean-up, no lighting correction).

## Step 6, Color by color

"Check each color found; change one or leave it out." A count line ("12 colors · 1 empty", `role="status"`), the heading row and one row per bead color, most beads first, with **Change** and **Empty** (FoundColorRow card, which covers the picker, joined rows, approximate swatches and names). The Change picker's "Add {bead} colors" opens with the converter's Finishes on; a change there is that row's alone.

- **Leave a color out** on the floating bar (eyedropper cursor): a press on a bead leaves its color out, a press on an empty one of a left-out color brings it back, in step with the rows. A background position is not a color.
- **Pointing at a row** (mouse or pen over it, keyboard focus in it, a finger held on it) draws one `accent-2` line, `--convert-hover-rim` (2px), **round each patch** of that color. A patch is the color's beads touching by a side or only by a corner; no line between two beads of a patch, a hole gets its own line, a lone bead its own rim. The beads inside are drawn as **no color** (`bead-empty` tiles, gaps kept), so a grey among greys is found as surely as an orange. Nothing else changes or dims. A left-out row rims where its color was.
- A left-out color's beads are empty tiles; the found background stays bare board.

## The loupe, Turn and Flip on the bar, the width in cm (ticket 1357), approved 2026-12-12

Signed off on 2026-12-12 in the local design canvas "Convert image: the loupe, Turn and Flip on the bar, width in cm" (`../bd-beads-ux/converter-grid-loupe-bar/`; the round of nine is `canvas-options.html`): **1A · Lens and cone** for the loupe, **2A · Picture pair first** for the floating bar, **3A · Stacked** for the Grid panel. Drawn on desktop (1710×907) and an iPad in landscape (1366×1024), light and dark, English and Russian, on the owner's picture (a 4-bead peyote strip in TOHO Round 11/0, cropped to the strip, turned so it lies flat, with the grid turned 90°). The owner had already settled what each part does (ticket 1357, 2026-12-12); the session settled how they look. The loupe, the bar and the panel are in the app. Built by tickets **1360** (the loupe), **1361** (Turn and Flip on the bar) and **1362** (the width and height in cm); the smallest grid of 1 bead on the short side is ticket 1364.

**The loupe (1A · Lens and cone)**, built by ticket 1360:
- **When:** the whole one-bead phase, whatever the bead's size on screen; none in the whole-grid phase, none from a reference image (no one-bead phase there).
- **Where it opens:** see ticket 1380 below (it replaced the place above or below the bead).
- **The lens:** a circle `--convert-loupe-size` (264px since ticket 1380, its 4px `canvas` ring included), a 1px `line-strong` outline, `elevation-3`, on `--convert-layer-tools`. Inside, the picture as cropped and turned, magnified, centred on the bead.
- **Its zoom follows the bead:** the bead's longer side as seen takes `--convert-loupe-fill` (30% since ticket 1380) of the lens's inside, at least `--convert-loupe-zoom-min` (2×) and at most `--convert-loupe-zoom-max` (8×) the stage's own scale. So the starting bead is magnified about 5×, a bead the size of a real one about 2×, always with its neighbours round it.
- **The cone:** a wedge from the bead's outline to the lens, the bead's two outer corners as seen from the lens joined to the lens's two tangent points: `ink` at `--convert-loupe-cone-alpha` (9%), its two sides 1px `line-strong`, on `--convert-layer-handle`, under the lens and under the bead's outline and corners. It starts at the outline, so nothing is ever drawn over the bead. `ink` follows the theme: a dark veil on a light stage, a light one on a dark stage. It follows the lens wherever the lens is moved.
- **The bead in the lens:** its outline (`--convert-grid-cell-line`, `accent-2`) and the Handle card's four corner brackets in `accent-2`, at the lens's zoom (the brackets' reach as the Handle card sizes it; the mockup's 12px, 22 on a coarse pointer). A corner dragged in the lens sizes the bead; the bead's body dragged in the lens moves it. Both are the same drags as the picture's (one code path: `cornerDragged`, `placeBead`), at the lens's precision. Since ticket 1380 the bead stays at the lens's centre: a drag slides the magnified picture, and a corner held in the lens holds the zoom, re-fitted on release in `--duration-base` on `--ease-out` (a jump under reduced motion). The corners on the picture stay and work as before.
- **The grip:** a pill on the lens's rim at 12 o'clock (since ticket 1380; it was on the side away from the bead), `--convert-loupe-grip-width` × `--convert-loupe-grip-height` (40 × 20; 56 × 44 on a coarse pointer), `elevated`, a 1px `line` edge (`line-strong` in dark), `elevation-2`, the `move-frame` icon at 14px, cursor `grab` (`grabbing` while dragged). A button named "Move the loupe" (its Tooltip the same). Dragged, the lens goes anywhere over the stage and the cone follows; where it was put is kept until the picture changes (a new picture, crop, Turn 90° or Flip) or the step is left, then it opens beside the picture again (also when the stage is resized). Arrows on the focused grip move it a bead as seen at a time (at least `space-8`).
- **Turn the grid 90° on the rim:** a round button `--convert-loupe-button` (32px; 44 on a coarse pointer), `elevated`, a 1px `line` edge (`line-strong` in dark), `elevation-2`, 62° round the rim from the grip (upper right), the icon `rotate-canvas-<Form factor>` at 16px (the bead turning, Icons README; not `rotate`, which is the picture's Turn 90° on the bar), Tooltip "Turn the grid 90°" under it. It turns the bead in the lens and on the picture (the grid), never the lens or the picture: the same action as the panel's Turn the grid 90° (`turnGrid`), no code path of its own. It stays in the panel as well; in the whole-grid phase it is in the panel only.
- **The lens is no longer `aria-hidden`:** its grip, its Turn button and its corners are in the tab order after the picture's corners; the magnified picture itself stays hidden from readers.

**The floating bar (2A · Picture pair first)**, built by ticket 1361. On every step once a picture is read, left to right:
1. **Turn 90°** (`rotate`) and **Flip left to right** (`flip`), icon only, each named by its Tooltip, then a divider. They leave the Crop panel (its **turn and flip** section goes; the panel keeps **picture**). Each is the wizard's own `turn` and `flip`, no code path of its own.
2. The step's tool and a divider: **Background** on step 4, **Leave a color out** on step 6 (unchanged).
3. **Compare**, off on steps 1 to 3 with its Tooltip "Beads come in step 4." (unchanged).
4. While zoomed past Fit, a divider and the zoom chip (unchanged).

Turn 90° turns the picture as cropped, the crop with it, a quarter to the right; Flip mirrors it left to right, the crop with it. Neither touches the grid: the Grid width and Turn the grid 90° stay as they are, and the placed bead (or the whole grid's offset) moves with the picture instead of going back to the middle. After step 4 a turn or a flip beads the turned crop again once, the Background tool's steps kept (ticket 0787). The bar's look is as it was (`elevated`, 1px `line`, `radius-lg`, `elevation-3`, the dividers); on a coarse pointer the icon buttons are `touch-target` wide.

**The Grid panel (3A · Stacked)**, built by ticket 1362. The **size** section, under **bead and technique**, top to bottom, each label over its Stepper with the unit after it and the reason line under it (`type-meta` `muted`) as today:
1. **Grid width** (i) `− 75.3 +` px (Grid size until ticket 1380), then **Grid height** `− 92.7 +` px and the **Free grid height** switch (ticket 1380).
2. **Width in beads** `− 30 +` beads (was "Width" with "beads across"), as today's Width.
3. **Width in cm** (i) `− 6.8 +` cm: ± moves it by 1 cm (the Stepper's names "Narrower by 1 cm", "Wider by 1 cm"); a typed value takes tenths, is rounded to whole beads, and the field then shows the true cm (beads × the bead's width as laid in the Technique, the grid's turn included, `seenBeadMm`). Its Info: "Type the width you want: it is rounded to whole beads, and the true width shows." At an end the button turns `faint` with Width in beads' reason line.
4. **Height in beads** (i) and **Height in cm**: two read-only rows, the name at the left in `type-control` `ink`, the value at the right in `ink` 500 with tabular figures, at least `control-height-plain` tall, no Stepper. They follow from the rows the picture covers. The Info: "The rows the picture covers with this grid. Change the crop or the grid to change it."
5. **Show the whole grid** / **Back to one bead**, as today.

All four values move together with the Grid width, the corners, the loupe and Turn the grid 90°, held to the same range (1 bead on the short side, ticket 1364; 1280 × 720 at most) with the same reason lines, which now say "The least is 1 bead on the short side." and "The least is 1 bead across.". The result line stays "30 × 4 beads · 6.8 × 0.7 cm". The panel scrolls at 907 tall as before; the size section is about 190px longer.

**States drawn:** the loupe at the starting bead and at a real bead's size, the bead at the picture's end, a corner dragged in the lens, the lens moved by its grip, the rim button hovered and pressed (the bead turned), the whole-grid phase without a loupe; the bar on steps 1, 3, 4 and 6, zoomed in, Turn 90°'s Tooltip; the panel at rest, a cm typed, at 1 bead on the short side, at the 1280 cap, the height's Info open; each in light and dark, English and Russian. Turned down: 1B (a lens on the bead's row with two hairlines and the rim as its grip: it hid the beads the bead is lined up against), 1C (a bigger lens with a magnifier's handle: it covered the most), 2B (Turn and Flip after Compare), 2C (Turn and Flip with words), 3B (a width × height table: a second layout on the iPad), 3C (cm first, Grid size last).

**Not drawn:** iPad portrait, the phone sheet and the contrast theme (the rules above hold; on a phone the loupe opens above or below the bead within the picture's area above the sheet). Strings were drawn in English and Russian; every app language is in `copy/convert.md` (The loupe, the bar and the width in cm, ticket 1357).

## The fixed loupe and Free grid height (ticket 1380), settled 2026-12-14

Settled in a grill session on 2026-12-14 (no design canvas: the loupe keeps 1A's look, the switch is the app's on/off row).

**The loupe:**
- **Where it opens:** once, in the stage's empty margin beside the picture, on the side (left or right) with more room, centred in that margin and across the stage's height. Where neither side holds the lens with `space-8` and half the grip round it (a wide photo filling the stage), it opens in the stage corner farthest from the bead. It **never moves by itself** after, whatever the bead does; only its grip moves it. A new picture, a new crop, Turn 90°, Flip, a resized stage or leaving the step opens it anew.
- **Size:** `--convert-loupe-size` 264px, held to 40% of the stage's short side on a small screen; the bead's longer side takes `--convert-loupe-fill` 30% of its inside, so the bead looks as big as before and the extra room is picture round it.
- **The bead is always at the lens's centre.** Dragging the bead, in the lens or on the picture, slides what the lens magnifies over the picture the way of the drag; nothing springs back. A corner dragged in the lens sizes the bead about its centre (both sides grow), the zoom held while the corner is held (the bead may outgrow the lens) and re-fitted on release, a jump under reduced motion. On the picture a corner still keeps the opposite corner put.

**Free grid height** (the size section, under Grid width):
- **Grid height** `− 10.1 +` px, a Stepper like Grid width's, always shown. While Free grid height is off it is locked (`aria-disabled`), reads the height the Bead gives, and its buttons' Tooltip says "It follows the bead. Turn on Free grid height to set it."
- **Free grid height**, the app's switch row (PanelSwitchRow) with an (i): "Set Grid height yourself, to match the beads in your picture. Each grid cell becomes one real bead, so the result is stretched to the bead's shape." Off at every conversion, never remembered; not shown from a reference image.
- On, Grid height and the cell's corners set the height apart from the width (a corner sizes each side to the pointer; on a focused corner ← → set the width, ↑ ↓ the height). Each side runs from the most beads that way to 1 bead.
- Off again, the height takes the Bead's proportions back, the cell's width and centre kept. Turn the grid 90° swaps the width and height. Peyote and brick stitch keep the half-bead stagger.
- Each cell is still one bead of the chosen Bead in its real cell, so a free height stretches or squashes the result to the bead's proportions: the picture is no longer always kept in shape.

## Step info (ticket 1388)

Designed in the `converter-step-info` session (iPad landscape, dark, English and Russian): 1A · Quiet glyph, 2A · Centered panel Modal, 3C · Loupe and pull back, 4A · Straight in. Every step explains itself behind one (i); Grid shows how, the first time.

- **Step info button:** an Info dialog button (Button card, Info button) on the head's title line, `space-2` after "3 · Grid"; on a phone, in the sheet bar beside the title, outside the fold button. Its name and Tooltip "About this step". It opens the step's **Step info**: an Info dialog (Modal card) titled with the step's name ("Grid"), its overview, then one entry per section of the panel, in the panel's order, under the section's own label. The texts are in `copy/convert.md`, Step info copy.
- **Section Info:** every section label of every step gets an Info tooltip button, `space-4` after it, centred on the label's line and adding nothing to its height (as the Step info button on the title's), whose Tooltip is the same string as that section's entry (one string, two places), at the wide measure. Color by color's one section has no label: its (i) follows the found-color count line ("12 colors · 2 empty"). Crop's section is the same picture section as Picture's and has the same text.
- **Gone:** Grid's "How to set the grid" Info on the size label, and the Infos on Grid width, Width in cm and Height in beads: their content is in the Grid texts. **Kept:** Free grid height's, Drop's (and every Technique setting's), How much to take's, Beads from's, Colors' and What pictures work's.
- **On the Canvas** (from a reference image, cell locked): the same Step info button, Grid's own on-Canvas texts; it never opens by itself, and has no demo.
- **Grid opens it by itself**, once per converter run (Back and Next inside the run don't reopen it), never on the Canvas, until **Don't show again** is ticked (a device preference). It comes **straight in** with the step: as Grid's panel appears, the scrim and dialog arrive together with the Modal's own arrive (`duration-base`), no wait for the stage. Its footer has the Checkbox and Close; from the (i), Close alone. Closed, focus goes to the panel's first control.
- **Grid's demo** (the dialog's demo box, full width, 16 : 6, `surface`, `radius-md`; only Grid has one). A **sample picture**, not the person's: a short peyote strip of black and yellow Delicas on a cream ground, drawn by the Project renderer, laid across the box's width 10px from its top. Under it, in the box's margin beside the bead, the **loupe** as the stage draws it (lens, `canvas` rim, `elevation-3`, the bead's longer side 30% of its inside, the `ink` cone at `--convert-loupe-cone-alpha` with `line-strong` sides), as big as the room under the strip allows (at most 160px). The cell is the stage's: `--convert-grid-cell-line` `accent-2` with corner brackets, shown on the strip and in the lens together. Plays once each time the dialog opens, one thing moving at a time, about 3.5s:
  1. the cell fades in, half again too big and off the bead up and to the left (`duration-base`); a 300ms hold;
  2. it moves onto one bead and its corners settle to the bead's size (800ms, `ease-out`); a 600ms hold;
  3. the loupe shrinks into the bead and fades (`duration-slow`, `ease-in`);
  4. the strip moves to the box's middle (`duration-slow`, `ease-standard`); a 150ms hold;
  5. the **full example**: the whole grid, as the editor's tiles, fades in over the strip (600ms, `ease-standard`), and it rests there.
  **Play again** (secondary, the box's top right, `space-8` in) plays it from the start. **Reduced motion:** nothing plays; the box shows two stills side by side, the loupe with the cell on its bead and the full example, and no Play again.

## Convert

Convert makes the Project the stage shows, adds it to the library and opens it, with the toast "Project “{name}” made from your picture. It is kept in this browser." The Name is the New Project form's, else the file's name; the Maker's name is the form's. Opened from the Menu or by a drop or paste, the form's names are not used. It opens upright whatever the Technique, unless the grid was turned. The page makes no Undo step and never touches the Project that was open.

## From the reference image

All settings in the reference image's Convert to beads popover (ReferenceImage card) opens this page with that picture and its kept part (as the crop), the Canvas's Bead and Technique, and the popover's source, Finishes and color count.

- Step 3 opens on the whole grid, the Canvas's own where the picture lies, at the size the picture covers. Grid width and Width can change; no Free grid height (the cells keep the Bead's shape), no one-bead phase, no Show the whole grid, no drag. Bead, Technique and Turn the grid 90° are shown off (`faint`, `aria-disabled`) with "The Canvas's bead and technique: the beads go where the picture lies on the Canvas."
- The destination reads "adds to · {Project}". Convert puts the beads where the picture lies, replacing what is there, as one Undo step "Convert to beads", closes the page and hides the picture (the toast has Undo). At another Width the picture is resized on the Canvas about its top-left corner, which Undo of the beads leaves resized. A picture turned on the Canvas still lays by its box.

## Leaving

- **Close (×), Escape, the browser's Back and every Menu action that leaves** go through the page's leave guard (ADR 0085). With no picture the page closes at once. Over the page the Menu opens on its root list, never on the New Project form, even with an empty library. Escape with a tool or a list open closes that first.
- **The browser's Back is Close:** opening the page puts one entry on the tab's history, taken off if the page goes another way. A reload or closing the tab asks the browser's "Leave site?" while a picture is set.
- **With a picture set** the guard asks (ConfirmDialogs card): "Leave the converter?", "Everything you set up here will be lost.", **Back to converter** (the default, and what Escape means) and **Leave** (danger-filled).
- Close with no Project open lands on the New Project form, where the person came from; otherwise the Project that was open before, with its Undo and Redo untouched. A Menu action that leaves goes where it says.

## Nothing remembered

Only the last conversion's Bead, its Technique with its Drop, where its colors came from and its Finishes are kept on the device, set by Convert (not from the reference image). The page opens on them, the first time on Miyuki Delica 11/0 in Peyote; a Bead or Technique changed on the New Project form in the same visit wins. A kept Bead that left the catalog, or a source this build doesn't know, opens on the first-time choice for that part. Grid width, Free grid height, the number of colors, the crop and the rest are never kept.

## Keyboard and screen readers

- The page is a `region` named "Convert image"; focus enters on Choose file. Tab order: the strip, the stage (drop zone, crop handles or grid, the floating bar), the panel, the footer.
- The result line, the found share, the found-color count and the reason lines are `role="status"`; errors are `role="alert"`. Tools and Compare are toggle buttons (`aria-pressed`); the footer's current step is `aria-current="step"`.

## Stacking

The page's own layers, lowest first, under the app's `--z-*`: `--convert-layer-pinned` (1, the found colors' heading), `-handle` (2, the crop handles and the ring), `-tools` (3, the floating bar and chips), `-chip` (4, Keep all, the loading line, the loupe, the pressed disc), `-dropping` (5).
