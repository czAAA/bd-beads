# Icons

Single-ink SVGs, drawn in `ink` because an `<img>` cannot inherit a color. The app inlines them through `AppIcon` with `stroke: currentColor`: take the file, never redraw it.

## How they are drawn

- 24-unit grid, keyline 3.5 to 20.5, stroke 1.75, round caps and joins, no fill. Containers have 2.5 corners, 1.75 for small modules. As few strokes as the meaning needs.
- **The signature is the bead:** where an icon has a point, a ray, a dot or a module, it is a round bead, a zero-length stroke (`M x y h.01`) at stroke 2.6. Use it where it carries meaning, not on every icon. Paint (a pencil) and Fill (a bucket with a teardrop drop) have none, so they read as the tools people know.
- Dotted lines are strings of beads (stroke 2.4, `0 4` to `0 4.5`): Select, Piece, the Mirror's axis.
- What the app makes from what you draw, or what lies under, is the same ink at `stroke-opacity` .35, never a second color.

## Size and color

- 15 in buttons, 16 in links, rows and messages, 18 in the Canvas strip, 22 for the brand mark, 28 for the Tool pill's color tile.
- An icon takes its text's color: `ink`, `muted` for chevrons, `accent-strong` when active, `on-accent` in a primary button, `danger` on what deletes, a message's tone, `faint` when disabled.

## Which icon means what

- An action takes its icon from the control registry (`src/composables/shell/controlRegistry.ts`), so it has the same one wherever it is offered.
- `menu` (three lines) is the Menu, `pattern` (a tall board of six beads) the Project panel, `library` (a cabinet of two drawers) the Projects library, `shelf` (books on a board) the Shelf.
- `palette` is Colors, so Colors and Paint never share a glyph. `frame` (four crossing lines) is every way to set a Frame; `ruler` toggles the Rulers; `hand` is the Hand tool.
- `device`, `sun`, `moon` and `contrast` are the theme choices, `globe` the language, `more` a "…" menu of what didn't fit.
- `share`, `sidebar`, `size` and `unlink` are in the set but nothing draws them.

## Notes on single icons

Only what the drawing doesn't say for itself.

- **`palette`** on the Tool pill is the one icon with a fill, and the fill is the maker's color. The tile fills the file's first path and recolors its last, so `palette.svg` keeps that order: the body first, the dabs last.
- **`rotate-canvas-<Form factor>`** is the Bead as the Canvas draws it, with its thread. The icon goes by the woven layer's Form factor, never its size or Brand. A new Form factor adds its drawing here (a test fails without one), and a Bead with none keeps `rotate-canvas`.
  - The file's `<g data-turns="">` is what the app turns with the Canvas, always onward, a jump under reduced motion; the arc never turns. The attribute has a value so the file is valid SVG on its own.
  - `rotate-canvas-cube` is the one icon with mitred corners, so it reads as square beside the Delica.
  - On the converter's loupe the same drawings, standing still, are **Turn the grid 90°**. The picture's turn is `rotate`, so the two never share an icon.
- **`axis-*`** show what you draw in solid ink and what the Mirror makes of it faint. **`picture-over-beads`** does the same with what lies under.
- **`fill`** has a drop and not a bead beside its bucket: a bead there reads as a bead, not as paint.
- **`convert-to-beads`** shows the picture and the beads: a bead grid alone reads as Grid, not as an action.
- **`eye-off`** is "No ads or tracking". `close` there would read as Close.
- **`crop`** (two offset corners) and `frame` (lines that cross) are kept apart, as are `shelf` and `library`: no two share a silhouette.
- **`save`** (the floppy disk) is only ever the action of saving a Project file. The saved state is `check`.
- **`apple-share`, `add-to-home` and `add-to-dock`** stand for Apple's marks in the set's own line, so its artwork isn't shipped.
- **`row-highlight`** is the same drawing on and off: the button's fill says which.
