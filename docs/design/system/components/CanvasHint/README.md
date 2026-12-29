# CanvasHint: the line that says how to move the open Canvas and names its keys (`src/components/canvas/CanvasHint.vue`)

## Look

One centred line near the top of the drawing area, in `muted`, each key a chip. It lies under every overlay and doesn't move with the Canvas.

## Behavior

- **Shown while the Project has no beads and no Frame,** not even an empty one, with the first-run welcome (FirstRunHints card). It goes with the first bead or Frame and comes back if the Project is emptied.
- **On touch** it says the gestures, with no chips; with a keyboard, the keys ([writing.md](../../writing.md), A help line fits the device in hand).
- **Its last part teaches the Radial toolbox,** by a right click or a hold: the one place that does. "Tools" stands for the pill, colors included. On touch it also says that holding a button shows its name, as nothing else does.
- **Not on a phone,** which has no room for it.

## Accessibility

`aria-hidden`: the same shortcuts are in Keyboard shortcuts (ShortcutsHelp card).
