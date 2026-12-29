# CanvasBackground: the drawing area's one background, and how it is picked (`src/components/palette/BackgroundColorPicker.vue`, `src/rendering/canvasBackgrounds.ts`)

The beads and the rulers sit straight on it: there is no board and no second fill. It colors the drawing area alone; the strip, the pill and every panel keep their own fills.

## Look

- **Three in each theme,** `canvas-bg-1` to `canvas-bg-3`: the default, a second step (a softer paper in light, the deepest dark in dark), and a mid tone where the theme's hardest bead to see still shows. All are neutral, because a tinted ground shifts how bead colors look, and three clearly different steps, because more were close copies of one another.
- **Custom color** is the way to any other ground. It is drawn in the light look on a light color and the dark look on a dark one, whatever the theme.
- **What follows the background:** tiles and gap (BeadBoard card, Tonal tiles), rulers and row marker. Each listed background has a ruler color that reads on it. On a Custom color the rulers are the nearest grey to the look's own that reaches text contrast, and the marker turns to the look's ink where it would not read. The outline and the empty bead of the draft look have their own color per background.
- **Off-shape** (Frame card) is `frame-off-shape`, darker than every listed background; under a Custom color as dark as that or darker, it is that color darkened.
- **High contrast** is white for every layer, with no swatches and no Custom color.
- **Exports** always print on `print-board`.

## Behavior

- **Each layer has its own Background,** saved with the Project (ADR 0079), so a Frame can sit on another color than the Canvas and a Project looks the same on every device. The Canvas's is picked in its Layer settings (LayerSettings card), a Frame's in its Margin color popover (MarginSheet card).
- **A layer stores the position, not the color,** so switching theme keeps the choice: 2 is the second of each theme. A Custom color is stored as itself, and serves both themes.
- **A view:** a change is no Undo step, Undo leaves it alone, and Row progress never holds it.
- **The device keeps the last one picked,** on any layer, for a new Project to start with; the New Project form does not ask.
- A Frame's beads, tiles and Off-shape take its own Background. Its rulers and margin sheet, and all round it, keep the Canvas's.

### The picker

- The swatches, then the Custom color tile (ColorPickers card), then the name and hex of the one shown.
- A pick applies at once. The Custom color tile opens its picker under the row, on the layer's Custom color, else on the one shown. Taking a color makes it the background; a press on a swatch takes nothing from the picker. A pick of a swatch keeps the Custom color on its tile.
- **The margin's** has an **Auto** swatch first, split corner to corner into the Canvas color and the margin color it makes, and a dot on the swatch that equals the Canvas color.

## Accessibility

- A radio group: Tab lands on the chosen swatch, or the first while a Custom color is shown; arrows move and apply at once. Custom color is a button of its own after it.
- The chosen swatch has a ring and a check mark, so the choice is never shown by color alone. Each is named with its place ("2 of 3").
