# QualitySlider: the three-stop slider for Export quality (`src/components/ui/QualitySlider.vue`, set up by `src/components/canvas/ExportSection.vue`)

How sharp the picture is saved: Low, Medium (at first) or High. It stands in the Export panel's folded **Export settings** (ExportPanel card) and has no fold of its own.

**It sets the PNG only.** The PDF's charts are lines and its other pages have a fixed sharpness (ADR 0076), so a PDF is the same at every stop.

## Look

- **Head:** the name in `type-control` `ink`, its Info button, and the chosen stop's word at the right in `muted`.
- **Track:** `slider-track` in `track`, filled with `accent` up to the thumb. **Thumb:** `slider-thumb` in `ink` with a `canvas` ring. The stops are the only ticks.
- **Under each stop:** its word, `ink` when chosen, else `body`, and a caption in `muted` that says what it is for in a crafter's words.
- **No DPI and no size on the stops:** a DPI means nothing to most people, so the figures are in the Info note, and the size is on the PNG button.

## States

- **Hover:** the thumb `accent-strong`; a stop `hover-fill`. **Dragged:** the thumb grows by `--slider-thumb-scale` and snaps from stop to stop.
- **Focus:** the ring stands outside the thumb, as an `ink` ring inside it would vanish. A stop has it just inside its edge, as every control.
- **Disabled** while an export runs, in `faint` and `accent-disabled-bg`. The switches beside it stay live.
- **High not possible:** where the device can't make a picture that big, High is drawn at Medium's DPI. The slider keeps its three stops, a line under it says so, and the Info note gives the DPI this device draws.
- **High contrast:** the track has a `panel-line` edge.

## Behavior

- The choice is remembered on the device.
- **The File size estimate** is in the Tooltip and the name of the PNG and PDF buttons, and nowhere else:
  - It is never less than the file: rounded up to a tenth of a megabyte, to a whole one from ten. Under a tenth it says so with "<".
  - The PNG's follows the slider; the PDF's follows only what changes its pages.
  - Until the print code has arrived, the Tooltip gives the file's extension alone.

## Sizes and input

- The input is `touch-target` tall with the stops pulled up under it, each at least `touch-target` and centred under its place on the track, so a press on a word moves the thumb.
- The three columns share the width at any size. Words and captions wrap; a word breaks only where it is wider than its column.

## Accessibility

- A native range, so touch drag, arrows, Home and End work. `aria-valuetext` is the stop's word and caption.
- The stops mirror it as radio buttons for a pointer and are out of the Tab order, so the slider is one Tab stop.
