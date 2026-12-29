# PaletteSwatches: the Palette as a grid of swatches, and adding and editing its colors (`src/components/palette/PalettePicker.vue`, `PaletteChosenLine.vue`, `AddColorPopover.vue`, `src/components/ui/AppSwatch.vue`)

The Project's own colors, in the color popover (ToolPill card). The colors are bead colors, the maker's data, never brand colors. There is no cap: the grid grows by rows and the popover scrolls.

## The grid

- **Eight columns** of square swatches, `space-6` apart, that wrap and never scroll sideways. On touch as many columns as fit at `--swatch-touch-min`. In Convert image's Change picker, wider than the popover, as many as fit at `--palette-swatch-min`.
- **One swatch everywhere** (`AppSwatch`): `radius-sm` with an inset `swatch-edge`, so ivory and black do not vanish. Its rings' gap is the surface it sits on (`--swatch-gap`).
- **Selected:** the `ring`, after a gap. **Recent:** a thinner `field-line` ring, on the Tool pill's three recents, each in its own slot, so a color is found where it was and the grid never shifts as colors are used. Selected wins.
- **Focus** has a band inside the ring (`--focus-ring-band`), so one of the two shows on any color.
- **Swatch letter:** while Letters is on (ToolPill card; off by default, saved with the Project), centred, in `swatch-mark-dark` or `swatch-mark-light`, whichever reads on the color.
- **Approximate:** in the Change picker a color with no measured hex has a dashed `field-line` outline outside it.

### Names

- **A code** reads as its color family and code, with the hex under it in the Tooltip; the code alone where the family isn't known. In a list, where a bare number would confuse a newcomer, the catalog is named before the code.
- **A Custom color** has no code and keeps its hex. A default color has its name.
- **Keys:** the first seven slots, counted across the sections, have a key in their Tooltip. A slot's key never changes as colors are used; the recents have their own (ToolPill card).

## Sections and Add another color

The Palette belongs to its Project, in a section per Color catalog plus **Custom colors** (ADR 0103).

- **A section** is a `muted` label line over its swatches, there only while it holds a color. Catalog names stay Latin in every language. A new Project starts with its Bead's default colors.
- **Order** is the Project's; a new section comes last.
- **Add another color** is one button under the last section, with **Pick color from canvas** beside it as a square of the same height.
- **Its popover** (`--add-color-popover-width`, the color popover's look) stands beside the Palette's, left of it or right where there is no room, their bottoms level. It never covers the Palette, so each color is seen landing in its section, and it stays open for the next. On a phone the two stack. Close or Escape shuts it alone; closing the Palette shuts both, and a press in the Palette leaves it open.
- **Bead colors** (opens here): the Bead chooser (Brand, Type, Size), starting on the first layer's Bead, over that Bead's list (BeadColors card).
- **Custom color:** the picker (ColorPickers card) over the **basic colors**. A press on one does what the picker's + does, so it is a plain button, never announced as pressed. One the Palette holds wears a `check` and is only selected. **Add all** adds the missing ones as one Undo step and leaves the paint color.
- **The two tabs are equally tall,** so the one just pressed stays under the pointer; stacked on a phone, neither holds height for the other.
- **A color whose hex another section holds** is added a shade apart, and a `Note` says which section has it, until the next add.

## Pick color from canvas

- **It waits for one press,** `aria-pressed` meanwhile. The color joins the Palette and becomes the paint color. Escape or choosing a tool ends it. It is no slot: it has no key and is not dragged.
- **From a bead,** its own color. **From the reference image,** where it shows and there is no bead, the nearest code of the Palette's Bead at that bead's centre. A bead always wins, and a hidden picture gives nothing.
- **The pointer** is the eyedropper, with a chip naming the color of the bead under it as the Palette would. An empty position or the picture shows no chip.
- **On touch,** which has no pointer to show, a toast says what to tap while it waits.

## Edit Palette

A mode of the Palette, entered by the pencil in the popover's head (ToolPill card). The popover always opens out of it.

- **A press on a swatch only chooses it:** the paint color stays and the popover stays open. The chosen one has the Selected ring. On entry it is the paint color, else the first; after a removal, the first.
- **The chosen color's line** stands under the sections and stays in view at the popover's bottom as a long Palette scrolls: `elevated`, `radius-md`, the swatch, its code and name on one line cut with an ellipsis, then three icons. An empty Palette has none.
- **Each icon is one more trigger of an action the app has,** with no code of its own:
  - **Letter** turns into the Swatch letter field: one or two of A to Z. Enter or leaving it saves, Escape keeps the old letter and the mode. **Two colors never share a letter:** one another color has is traded, a `Note` says which got which, and one Undo puts both back.
  - **Remove** asks first.
  - **Replace** closes the popover and opens the strip (ReplaceColor card).
- **A section's label line is its drag handle.** While dragged the section lifts (`elevation-2`) and a `focus-ring` line shows where it lands. At the line's end, **Remove section**.
- **Add another color and Pick color from canvas** are off meanwhile.

### Removing

- **Every color can be removed,** default ones and the last section too: Add another color is the way back. The ways are Edit Palette, Delete or Backspace on a focused swatch, and a second press on a Bead colors row. At rest no swatch shows a remove sign.
- **It asks first** (ConfirmDialogs card) and says how many beads go too. Only a Bead colors row whose color no bead wears goes at once.
- **The beads painted in it leave with it,** on both layers and among Folded beads, as one Undo step, so no bead is left with a color that has no Swatch letter.
- **The toast's Undo** puts the color back in its slot, selected again if it was, and its beads where their places are still empty.

## Reordering

- A swatch is dragged to another slot of its own section, never to another section, in Edit Palette and out of it. A press that becomes a drag is no click. On touch the drag starts with a hold, so the grid can be scrolled.
- Alt+Left or Right moves a focused swatch, Alt+Up or Down a focused section.

## Accessibility

- The grid is one Tab stop: arrows, Home and End move in it. The chosen line's icons come after the swatches.
- Every swatch has a name, ending with its letter while Letters is on or in Edit Palette. The chosen one is `aria-pressed`.
- Delete and Backspace act on the focused swatch, not on the Selection, whether it is the chosen one or not.
- The line's icons stand far enough apart that no `touch-target` lies over another.
