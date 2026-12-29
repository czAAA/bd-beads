# ColorPickers: the Custom color button and the picker it opens (`src/components/palette/CustomColorPicker.vue`, `CustomColorPanel.vue`)

The app draws the picker itself, so it is the same on every device.

- **The button** is a swatch-sized tile, `elevated`, hatched in `muted` with a plus: any color, never a fill of the chosen one. It takes the `ring` like a swatch when its color is the one in use.
- **With the button:** the Canvas's Background, the margin color (CanvasBackground, MarginSheet cards) and Convert image's Change picker. The picker opens inside the same popover, under it.
- **Without it,** always open: the Custom color tab of Add another color (PaletteSwatches card) and of the Replace color strip.

## The picker

- **Wheel** (`--color-wheel-size`): hue round it, saturation from the centre, always at full brightness, as brightness is the slider's. A pick on it while the color is nearly black lifts the brightness to full, so a tap gives the color tapped.
- **Brightness slider** (`--color-slider-height`). The thumbs (`--color-thumb-size`) have a `panel` edge inside a `ring`.
- **Preview** of the color. Where colors are collected it is a button with a +, in the swatch mark color that reads on it: it adds the color to the Palette and the picker stays for the next. The Background and margin pickers choose one color, so theirs is plain.
- **Hex field:** three or six digits, with or without the #. A wrong one has the `danger` edge and a `Note`, and goes back to the current color when left.

## Behavior

- **Behind its button** it previews only. A press outside, Enter or Escape takes the color once it was touched and closes; left untouched, it takes nothing. Enter on a wrong hex takes nothing and keeps the picker open. A press on a swatch beside it picks the swatch.
- **Always open,** it takes nothing by being left: + or Enter adds the color. In the Replace color strip each release or step of a thumb applies.
- **It opens on** the custom color in use, else the paint color, else a red.

## Accessibility

- The wheel and the slider are `slider`s that read out their values; arrows move them, Shift ten times as far. Tab goes wheel, slider, preview's +, hex.
- Escape on an untouched picker gives focus back to the button.
