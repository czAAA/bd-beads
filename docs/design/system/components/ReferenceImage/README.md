# ReferenceImage: one picture under or beside the beads, to trace, copy from or turn into beads (`src/components/canvas/ReferenceAdjust.vue`, `ReferencePictureBar.vue`, `ReferencePreviews.vue`, `ConvertToBeadsPopover.vue`, `src/components/project/ReferenceImageSection.vue`)

One picture a Project. Over the bead area at a low opacity it is a guide to bead over; beside the pattern at full opacity it is an example to copy from. These are two uses, not two modes.

It is always called **Reference image,** never "background image": the Background is a layer's color (CanvasBackground card).

## On the Canvas

- **It lies over every layer's Background and under every bead,** and pans, zooms and turns with the Canvas. The rulers, the margin sheet and the Frame's line are drawn over it.
- **Empty positions stay readable:** it lies over the tonal tiles, and they show through it by its opacity (BeadBoard card). Where outlines are drawn instead (high contrast, the draft look), empty beads turn see-through, more so as the picture shows more, and always keep their rim.
- **Opacity** has four steps, a new picture's at half.
- **Never printed:** not in the PNG, the PDF, the library's thumbnails or the Homepage.
- **No tool can grab it.** Only its handles and its bar move it, so a stroke, a Fill or a Selection over it never does.
- **A new picture** is fitted, centred, into the box round the Canvas's beads and the first Frame; on a Canvas with neither, into what is in view. It lands shown and the Project panel closes; the tool stays.
- **How it is laid is a view, like the Background:** place, size, turn, crop, opacity and shown or hidden are saved with the Project, are not Undo steps, and Row progress never holds them.

## Handles

On the picture whenever it is shown in the editor, whatever tool is in hand, so it can be resized and turned at any time. Drawn at one size at every zoom.

- **No outline** round the picture, so no line crosses the beads being traced.
- **Four corners,** `ink` (Handle card). The picture keeps its shape and the opposite corner stays put. There are no edge handles, as stretching one side would spoil the tracing. From 4 beads across to ten times the Canvas's box.
- **The size, while a corner is dragged,** stands in a chip beside the pointer: the beads the picture covers and their measure through the Bead. It is the size Convert to beads makes.
- **Turn handle** (`--reference-turn`, a dashed `ink` stem, `accent` while dragged): turns freely and snaps near each quarter turn, with Shift to every 15°. A chip shows the angle.
  - It stands below the picture, as the bar stands above; above it only where there is no room below. It keeps clear of a Frame's margin sheet and, on a picture turned over, of the bar.
  - While it is held it keeps its side and distance: one that changed sides under the pointer would turn the picture half round.
- **Over the Frame's own handles** the picture's take the press. A second finger cancels a drag and pinches the view.

## Picture bar

The picture's own actions, on the picture. A `canvas` pill (`--picture-bar-height`) centred over the picture's top edge, or over the margin sheet it lies under; with no room above, just inside the top edge.

- **It stays level** when the picture turns, and **stays with the picture:** it is held in view only while it still stands on it. Out of view it is hidden, so Tab doesn't reach it. It is away while a handle is dragged.
- **Everything is always shown,** nothing folds away. In order:
  1. **Move grip,** a pill like the Frame's Move bar: drags the picture. It is the only way to move it, as a press on the picture is the tool's.
  2. **Crop,** pressed while crop mode is on.
  3. **Set Frame around the picture.**
  4. **Convert to beads,** pressed while its popover is open.
  5. **Picture over the beads,** a toggle: the picture is drawn last, over the beads and the Frame, at its opacity, to check the beads against it. For the session only, and off when another Project opens. Every tool still works.
  6. **Opacity,** a small SegmentedControl.
  7. **Replace** and **Remove** (`danger`), the same actions as the Project panel's.

### Crop mode

- The corners turn `accent-2`, four edge handles join them, and the Turn handle goes. A handle hides a part of the picture or shows it again; the picture's size and place never change.
- **It is free, not snapped to beads,** and never leaves less than the smallest size of a picture.
- Crop pressed again, Escape or a press outside ends it. A press on the bar or in Convert to beads' popover doesn't.
- **Everything sees only the part that shows:** the size, the Frame round it, the beads made, Pick color from canvas. The size follows the drag.
- It turns and scales with the picture. Replace starts uncropped.

### Set Frame around the picture

- **Pointing at it or focusing it previews the Frame** in `accent-strong`: its line (`--frame-preview-line`), its margin sheet, dashed, and a tag with its size.
- **A press adds a Frame** round every position whose centre lies on the picture, in the Canvas's Technique, as Frame from Selection does: it starts on a whole stitch, so it can be a row taller than the picture, and the beads inside move into it. The Frames already there stay. One Undo step.
- **Off** with the reason when the Project holds as many Frames as it can, or the picture covers no position.

## Convert to beads

- **Off** with the reason under 4 positions a side, and over the size of a Large Schema, which Convert image is for.
- **The popover** (`--convert-popover-width`) stands beside the picture, level with the bar, so the picture's place stays in view: right of it, else left, over the picture and its bar (`--convert-popover-layer`). It is not modal: the bar and the handles still work.
- **In it:** the size, with an Info on where it comes from; Beads from, Finish and Colors (ConvertImage card, Step 5, Colors); a swatch for each color; how many beads it would replace; **All settings,** which goes on in Convert image with everything set here (ConvertImage card, From the reference image); and **Convert,** which counts the beads.
- **It always opens on the picture's own colors.** The number of colors and the Finishes are kept for the next opening. Here the most colors is the number the picture's beads have, up to 256.
- **Where the picture had to be reduced, a color of fewer than ten beads joins its nearest,** which Convert image doesn't do.
- **The picture is drawn as the beads it will make** while the popover is open, inside a dashed line with a "preview" pill. While it is dragged, read or too small or big, it shows as itself: making the beads takes far longer than a frame of the drag.
- **Convert** puts the beads on the positions whose centres lie on the picture, as it lies, turned too, in place of what is there. One Undo step.
  - Each goes to the layer on top at its place, a Frame's in the Frame's own positions; where a gap between a Frame's beads is on top, none does.
  - Where the picture is see-through, the bead there stays. Rows marked done and the margin are kept, as from every tool.
  - A catalog's colors join the Palette with their codes.
- **Then the picture always hides.** The toast's Undo takes the beads back and shows it again.

## Canvas strip button

- **Without a picture** it isn't a toggle: it opens the file picker, and its Tooltip has no key, as `I` only shows and hides.
- **With one** it shows and hides the picture. Showing one that isn't wholly in view pans the Canvas the shortest way to it, the zoom kept.
- **A file refused** from here or from the bar opens the Project panel on the section, so every refusal reads in one place.

## Project panel section

- **Folded,** it says the opacity and whether the picture is shown. An Info button says what files work, and where the picture is kept.
- **Without a picture:** one row to add it.
- **With one:** a row that isn't a button, with the thumbnail, the file's name and the size as stored; Opacity; **Replace,** which keeps the place, the turn, the width and the opacity; **Remove** (`danger`), which asks first and is not an Undo step (ConfirmDialogs card).
- **Show and hide isn't repeated:** it is the strip's button.
- **Under the first row:** the reason a file was refused, in `danger`, or a loading line while one is prepared.

## Limits and saving

- **Files:** as Convert image (ConvertImage card, Adding a picture).
- **Stored smaller:** at most 2048 pixels on its longest side and 1 MB.
- **Kept with the Project,** in the library and inside its `.openbeads` file (ADR 0089).
- **Where the device refuses to keep it,** the picture shows for the session and the Project panel says it isn't saved.

## Sizes and input

- On touch the bar's buttons and the handles are `touch-target`, and the bar is taller.
- Reduced motion: the bar comes without its fade, and nothing else moves by itself.

## Accessibility

- **The picture** is a `group` named with its opacity and turn. Every change is announced.
- **The bar** is a `toolbar` and one Tab stop, walked by ← →, Home and End. Opacity is a Tab stop of its own, as its arrows choose the step.
- **The Move grip has the handles' keys:** arrows move the picture a bead the way they point on the screen, with Shift ten; `+` and `−` resize it by a tenth; `[` and `]` turn it by 15°. So the corners and the Turn handle are not Tab stops.
- **Crop mode's handles are Tab stops,** and arrows move them the same way.
- **The popover** is a `dialog`. Focus goes to its first control, and back to its button on Escape or Close.
