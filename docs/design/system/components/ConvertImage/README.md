# ConvertImage: the page where a picture becomes beads, in six steps (`src/components/import/ConvertImageWizard.vue`)

An App page in the canvas box (ADR 0085, ADR 0086). The picture becomes a new Project, or beads on the open one when it comes from the reference image. The converter only reduces, matches and places colors (ADR 0010).

## The page

- **Parts:** the Canvas strip on top, with a Close (CanvasStrip card); the **stage**, the picture or the beads; the current step's **panel** at its right; the **step footer** across both (StepFooter card). The editor stays as it was beneath.
- **Steps:** Picture, Crop, Grid, Background, Colors, Color by color. Picture moves on to Crop by itself when a picture lands. Every step has a good default, so Next to the end and Convert works without setting anything.
- **Going back** and changing something converts again on the next step that shows beads, and nothing is asked. What still applies is kept: the Background tool's marks are replayed, and a color changed or left out stays so while its found color exists.
- **Nothing is converted before Background.** The first three steps show the picture, the last three the beads. Coming back with nothing changed converts nothing.
- **The beads are drawn as they will print,** in the light look in every theme.
- **Opens from** the New Project form, the Menu, a picture dropped or pasted on the app, and the reference image's All settings.

## Layouts

Chosen from the page's own size, on every resize and turn; a square page counts as landscape.

| Layout | Page | What differs |
|---|---|---|
| Desktop | landscape, from 1024 wide | the zoom stands in the floating bar |
| Side | landscape, narrower (a phone on its side) | less room round the picture |
| Tablet | portrait, from 600 wide | the bar's tools keep their words |
| Phone | portrait, narrower | the panel is a sheet under the picture, the footer two rows |

- The panel is `--convert-column-width` wide, `--convert-column-width-narrow` in a window under 1200.
- Nothing stands under a notch or a home indicator: the page and the footer keep clear of the safe-area insets.

## The panel

- **Only the current step's settings,** never in a popover off it. `canvas`, a `panel-rule` edge towards the stage.
- **Head, always in view:** the step's number and name in `type-title`, the Step info button, and the step's one line in `type-meta` `muted`.
- **Settings scroll,** in sections parted by a `line-soft` rule, each with a `type-label`. Numbers are Steppers. How much to take is the one slider, as it is felt for while the beads change.
- **Result line, always in view at the foot,** `type-meta`, the numbers in `ink`. A long file name wraps, never cut.
  - Picture and Crop: the file and its own size in pixels. Grid: beads and centimetres. Then: beads and colors.
  - The beads are those the Project will hold, so no background and no color left out.
- **A refused file** shows its Message under the head, and the picture already in stays. With none in, the Message is in the drop zone.
- **On a phone** the panel is a sheet with `radius-lg` top corners. Its head, without the step's line, is a button that folds it to that one row, so the picture takes the room. Every step opens it again. It is as tall as its settings, at most `--convert-sheet-max` of the room, then it scrolls.

## The stage

On `box`. The picture or the beads are fitted with room round them (`--convert-fit-*`), so the floating bar never covers them at Fit.

- **The beads are the crop's alone:** none is laid round it. One on its edge may read up to half a bead past it.
- **Drawing:** the Canvas's own look (BeadBoard card), a color left out drawn as an empty position. A very large pattern, or beads of a few pixels, is drawn in the draft look.
- **It must keep up at the largest size,** in Safari too. A fill per bead stalls it there; the rim's pieces are filled one at a time, as one path for all took seconds.
- **While colors are being reduced** a loading line (Loading card) stands over the beads.
- **Zoom** changes the view only: steps from Fit to eight times it by the keys and the buttons, and freely by ⌘ or Ctrl + wheel and by pinch. Past Fit a mouse drag pans, a finger scrolls, and the zoom buttons show: in the floating bar on Desktop, else in a box above it. There is no zoom while cropping. The Canvas beneath is never zoomed.
- **Chips** (`canvas`, a pill, `--convert-chip-height`) over the stage name Compare's sides and say what Leave a color out does.

### The floating bar

Centred over the stage's bottom edge (`--convert-tools-lift`), `elevated`, `radius-lg`, `elevation-3`. It wraps rather than cut a tool.

1. **Turn 90°** and **Flip left to right,** icons only, on every step. They turn the picture, and its crop, marks and placed bead with it, never the grid. With no picture yet both are off, and their Tooltip says to add one first. Before Grid was seen, a turned picture gets its own opening size; after, the grid width set stays.
2. **The step's tool:** Background on Background, Leave a color out on Color by color. Off on arriving, and off again on leaving the step or by Escape. The bead under the pointer has an `ink` ring with a `canvas` halo.
3. **Compare,** off on the first three steps, with the reason.

Where the window is under 1024 wide or in portrait the tools are icons only, but on Tablet.

### Compare

The beads against the picture they are read from: cropped, turned, and with the found background cut out once Background is left.

- **A press turns it on and it stays. A press held** shows the picture in the beads' place until let go, and turns nothing on. Enter and Space do both too, so they act on letting go. A holding finger has an `accent` disc under it.
- **Wide:** the picture and the beads in two halves at one scale and one zoom. Panning one pans both.
- **Window under 1024 wide or in portrait:** no room for halves, so it is a SegmentedControl, Beads or Picture. Crossing that width turns Compare off, and so does going back to a step without beads.

## Adding a picture

- **With none,** the stage is a dashed drop zone: Choose file (the one primary), Paste and, on touch, Take photo; an Info button says what pictures work and the limits, and the Beta chip stands beside the title. It scrolls where large text makes it too tall. What to say on touch differs, as there is nothing to drop there.
- **Limits:** PNG, JPEG, GIF or WebP, up to 50 MB. Over 16 megapixels it is read smaller, not refused, and still says its own size.
- **Paste** works anywhere on the page. A picture is taken even with a field in focus; text goes into the field. With nothing to paste it says nothing.
- **A slow picture** shows the Loading card's beads with the file's name and size.
- **A refusal** is a `danger` Message (`--convert-message-width`), by the Error pattern of `writing.md`.
- **Dragged over the page,** the whole page says it can be dropped. **Over the app,** a card does (`--picture-drop-width`), and dropping opens this page, as a paste there does: only in the editor, and not while a dialog is open. An `.openbeads` file is never taken for a picture: Import has it.
- **A new picture starts its own** crop, grid width and place, height by the bead, How much to take and marks. It keeps the Bead, the Technique, where the colors come from, the Finishes and the number of colors.

## Step 1, Picture

Without a picture the panel says there is nothing to set. With one: the file's name, cut in its middle and whole in its Tooltip, its size, which never breaks, and **Replace,** a menu of the same ways in.

## Step 2, Crop

The panel is Picture's. The stage shows the whole picture with eight `accent-2` handles (Handle card), an `ink` line with a `canvas` halo (`--convert-crop-line`, `--convert-crop-halo`), and the part outside faded (`--convert-crop-dim`).

- **A crop is a part of the picture, never of the beads:** it moves by whole pixels and doesn't snap to beads. At least 8 pixels a side.
- **Keys:** a handle moves one bead at the size on show, with Shift ten.
- **While something is trimmed,** a drag inside moves the crop whole, and **Keep all** over the picture puts it back.
- **There is no Done:** leaving the step keeps the crop. An unchanged one converts nothing. It is never remembered.

## Step 3, Grid

The picture, not converted, with a grid laid over it: the person sets how big one bead is on the picture, and reads how many beads and centimetres that makes.

### The settings

- **Bead and technique** come first, so the cell has its shape before it is lined up. Then **Turn the grid 90°:** the beads lie the other way across the picture, which doesn't move. The grid width stays as seen, and the Project's Frame comes out turned a quarter.
- **Grid width,** one bead's width in picture pixels, to a tenth. **Width in beads** and **Width in cm** are the same setting in other units and move with it. The buttons step the grid width by a tenth (with Shift by one) and cm by one; a width typed in cm is rounded to whole beads, and the field then shows the true one.
- **The half bead** that a stagger across adds counts when a width in beads is fitted, so a picture cropped tight to a strip gives its number of beads. No size on show adds it.
- **Heights in beads and cm are read-only:** they follow from the rows the picture covers.
- **Grid height** follows the Bead's shape and is locked, with the reason, until **Free grid height** is on. Then it is set apart from the width, to match the beads in a picture of beadwork. Each cell is still one real bead, so the result is stretched to the bead's shape. Off again, the cell keeps its width and centre. It is off for every new picture and never remembered.
- **At a limit** the button is off, and under the widths the reason stands.

### Limits

- **At most 1280 × 720 beads,** whichever way the picture lies, at least 1 on the short side.
- **It opens at about 60 beads across,** a small piece a beginner would start with, and at least 8 on the short side. Flat art and pixel art open on whole blocks of pixels where that comes close to 60, so pixel art stays exact; a picture narrower than 60 pixels has one bead a pixel.
- **A width the person set stays** through a new crop, held to the limits.
- **Every cell whose centre falls on the picture becomes a bead.** The grid is drawn a little past it, only for lining up.

### One bead, then the whole grid

1. **One bead:** the step opens on one cell in the picture's middle, with an `accent-2` outline (`--convert-grid-cell-line`) and corner brackets. Drag it onto a bead of the picture and size it by a corner; the opposite corner stays. It has corners only, as its height follows its width.
2. **Show the whole grid** lays every cell from that one, so a drift at the far edge shows. A drag anywhere then moves the grid. Back to one bead returns to the cell.

- **Next works from either.** Coming back shows it as it was left. A new crop puts the cell back in the middle.
- **Keys:** arrows move the cell or the grid one picture pixel, with Shift ten; on a corner they size it by tenths, with Shift by ones. With a free height ← → set the width and ↑ ↓ the height.
- **Look:** the editor's tonal tiles (BeadBoard card), and the gap between them is the grid. Over the picture the tiles are clear and the gap is `ink` with a `canvas` edge each side (`--convert-grid-*`), so it reads on cream and on near-black. Very small beads are drawn in blocks of eight.

### The loupe

For the whole one-bead phase, a round lens (`--convert-loupe-size`, smaller on a small stage) magnifies the bead, always in its middle with its neighbours round it. The bead fills `--convert-loupe-fill` of it, within `--convert-loupe-zoom-min` and `--convert-loupe-zoom-max`.

- **It stands beside the picture,** in the wider margin; where neither has room, in the corner of the stage farthest from the bead. **It never moves by itself** after that. Only its grip moves it, by a drag, or by arrows a bead at a time. A new picture, crop, turn, flip or stage size, or leaving the step, opens it anew.
- **A cone** from the bead's outline to the lens (`ink` at `--convert-loupe-cone-alpha`, `line-strong` sides) ties them. It starts at the outline, so nothing covers the bead.
- **The bead can be moved and sized in the lens,** more precisely than on the picture. The picture slides under the lens, as the bead stays in the middle, so a corner there sizes the bead about its centre. The zoom holds while a corner is held and fits again on release.
- **On its rim:** the grip (`move-frame`) and Turn the grid 90°, whose icon is the bead turning, as it turns the grid and not the picture.

## Step 4, Background

Leaves the background out. There is no switch and no Keep button: How much to take at 0 keeps everything.

- **How much to take** (ValueSlider card) is how far a color may be from the background's and still go. It opens at 10 for a photo and at 0 for flat art and pixel art. The share of the picture found stands under it. A turn or a flip keeps it.
- **A found bead isn't drawn:** the board is bare there, with no mark or hatch, so the subject stands as it will be woven and a removed bead never reads as a color. While the slider is held, what it has just added is `accent-2` (`--convert-found-fresh`).
- **The Background tool:** a press on a found bead keeps its patch, on a kept bead takes it away, and a drag does so for every bead it crosses, as one step. A patch is joined beads within twice How much to take of the pressed one, and at 0 as wide as at 10. A touch drag draws, it doesn't scroll.
- **Undo and Redo** walk the slider's drags and the tool's steps. **Start over,** there once the tool has made a step, takes back only the tool's, as one step. None has a shortcut.
- **The found beads go on leaving the step.** Until then the colors are counted from the whole picture, so the slider converts nothing; after, the background doesn't use up the number of colors.
- **What counts as background:** colors touching the picture's edges, taken inward as far as they join, also across places with no color. A color that hardly touches an edge, or is much more common in the middle, is the subject.

## Step 5, Colors

Beads from, Finish and Colors in three rows, their labels at the left: one component (`BeadsFinishColors`), which Convert to beads on the Canvas shares (ReferenceImage card).

- **Beads from:** the picture's own colors, or a Color catalog, whatever the Bead is; the list says the size its codes are for and how many, and a long name wraps, never cut. It opens on the device's last choice, else on the Bead's catalog, else on the picture's own. A catalog that didn't load says so.
- **Finish** is never empty: every one ticked, or none, is All. The names ticked are cut with an ellipsis (`--convert-finish-value-width`). Under the picture's own colors it still opens, says they have no Finish, and changes nothing.
- **Colors:** 12 at first. The most is the number of bead colors this picture can give from that source, up to 256. Where fewer come out than asked, both numbers stand beside the Stepper, and with a catalog the reason under it.
- **Only one of the two lists is open at a time.**

**Matching:** a bead takes the color most of its area has. The picture is reduced to the number asked, then matched.

- A catalog gives the codes made in the Bead's size, else in 11/0, none discontinued. Two codes that look alike never both come out.
- A code whose color was read from a real bead wins over a slightly nearer one that wasn't.
- **No color is dropped for having few beads, and no bead is changed after the match:** no clean-up and no lighting correction.

## Step 6, Color by color

How many colors there are and how many are left out, then the table with a row for each (FoundColorRow card).

- **Leave a color out** on the floating bar: a press on a bead leaves its color out, on an empty one brings it back, in step with the rows. The background is not a color.
- **Pointing at a row** draws an `accent-2` line (`--convert-hover-rim`) round each patch of its color; beads that meet at a corner are one patch. The beads inside are drawn as no color, so a grey among greys is found as surely as an orange. Nothing else dims. The row of a color left out rims where it was.

## Step info

Every step explains itself behind one Info button.

- **The Step info button** stands after the step's name and opens an Info dialog (Modal card): what the step is for, then an entry for each section of the panel. Each section's own Info button gives that same entry ([forms-and-states.md](../../forms-and-states.md#form-rules)) in the wide Tooltip. On Color by color, which has no section label, it follows the count.
- **Settings with an Info of their own:** Free grid height, the Technique's settings, How much to take, Beads from and Colors. The rest is in the section's.
- **Grid's opens by itself,** together with the step and not after it, once per run and until **Don't show again** is ticked (remembered on the device). Never when the picture comes from the reference image, where Grid has its own text and no demo.
- **Grid's demo** plays once each time the dialog opens, one thing moving at a time (`--step-info-*`): the cell settles on a bead with the loupe on it, the loupe goes, the whole grid fades in. The picture is a sample, not the person's. **Play again** repeats it. Reduced motion shows two stills, the first and the last, and no Play again.

## Convert

Makes the Project the stage shows, adds it to the library and opens it, with a toast.

- Its name is the New Project form's, else the file's. Opened from the Menu, or by a drop or a paste, the page doesn't use what the form holds.
- It opens upright, whatever the Technique, unless the grid was turned.
- The page makes no Undo step and never touches the open Project, but from the reference image.

## From the reference image

All settings in its Convert to beads (ReferenceImage card) opens this page with that picture, its crop, the Canvas's Bead and Technique, and the source, Finishes and number of colors chosen there.

- **Grid** shows the Canvas's own grid where the picture lies, at the size it covers. Only the width can change: the Bead, the Technique and the grid's turn are off with the reason, as the beads go into the Canvas's positions. There is no one-bead phase, loupe, free height or drag.
- **Convert** puts the beads where the picture lies, in place of what is there, as one Undo step, and hides the picture; the toast has Undo.
- **At another width the picture is resized** on the Canvas about its top-left corner, and Undo of the beads leaves it so. A picture turned on the Canvas is laid by the box round it.

## Leaving

- **Close, Escape, the browser's Back and every Menu action that leaves** ask first while a picture is set (ConfirmDialogs card), and go at once without one. Escape closes an open list or turns a tool off before that.
- **A reload or closing the tab** gets the browser's own question while a picture is set.
- **After:** the Project that was open, its Undo and Redo untouched, or the New Project form where there is none.
- **The Menu over the page opens on its list,** never on the New Project form, even with an empty library.

## What is remembered

Only the last conversion's Bead, Technique with its settings, source of colors and Finishes, kept on the device by Convert (not from the reference image). A Bead or Technique changed on the New Project form wins. A part this version doesn't know opens as the first time: Miyuki Delica 11/0 in Peyote.

## Accessibility

- The page is a `region`. Focus enters on Choose file; when a picture lands it goes to Replace; when Grid's Step info that opened by itself closes, to the panel's first control.
- **Tab order:** the strip, the stage, the panel, the footer. On the stage the loupe's corners, grip and Turn button come after the picture's corners. The magnified picture is hidden.
- **Said politely** (`role="status"`): the result, once it has rested; the share found; the count of colors; the reasons under a Stepper. Errors are `role="alert"`.
- Tools and Compare are toggles (`aria-pressed`). With the halves on, one canvas speaks for both.
- **On touch** the chips, the grip, the rim's button and the controls of Colors grow to `touch-target` or their `-touch` size.

## Stacking

The page's own layers, lowest first: the table's heading (`--beads-table-layer`), the handles, the cell's ring and the cone (`--convert-layer-handle`), the bar, the chips and the loupe (`--convert-layer-tools`), Keep all, the loading line and the pressed disc (`--convert-layer-chip`), a picture dragged over (`--convert-layer-dropping`).
