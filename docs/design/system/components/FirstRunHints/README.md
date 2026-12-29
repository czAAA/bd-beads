# FirstRunHints: what an empty Project says (`src/components/canvas/FirstRunHints.vue`)

A welcome in a few lines and nothing else: no caption beside a control, no arrow, no ring, no button, nothing to dismiss.

## Look

- Centred on the drawing area, under the CanvasHint line, on `z-canvas-overlay`. It doesn't move with the Canvas.
- **The first line leads,** a size larger in `body`. The others are `muted`.
- **A tool's or key's name is a word, not a chip:** `ink`, a little heavier, at the line's own size. A boxed icon reads louder than the sentence it sits in.

## Behavior

- **It says, in order:** how to place a bead, that a Frame is what exports and starts progress, that Projects are kept only in this browser, and how to save a file. Where the work lives is a calm fact, with no alarm word, warning color or icon.
- **In an Installed app that keeps its own library** (iPhone, iPad, Safari on a Mac), while that library is empty, a last line says how to bring Projects over from the browser. Never where the app shares the browser's library.
- **Touch or keyboard words** follow the device in hand ([writing.md](../../writing.md)).
- **Shown whenever the open Project has no beads and no Frame,** not only the first one; nothing is remembered. It fades out over `--duration-fast` with the first bead or Frame, and comes back if the Project is emptied.
- Not with no Project open (EmptyCanvas card), in the Homepage's demo or on exports.

## Accessibility

`aria-hidden` and `pointer-events: none`, so the first press on the Canvas paints the first bead. The same help is in Keyboard shortcuts and each control's Tooltip.
