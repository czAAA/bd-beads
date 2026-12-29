# EmptyCanvas: the canvas box while no Project is open (`src/components/canvas/EmptyCanvas.vue`)

## Look

- The canvas box keeps its place and the strip. The drawing area shows what a new Project's empty Canvas shows: the empty positions of the default Technique and Bead, on the device's last Background, edge to edge.
- The message floats over it, centred: a title in `control`, a line in `muted`, and one row with **New Project** (`primary`) and **Import file**.

## Behavior

The Menu opens by itself on its New Project form whenever the box comes to this. The message has three cases:

- **A panel is over the Canvas:** no message, only the positions. The panel is the message, and one behind it would show cut by its edge.
- **Nothing deleted:** what to do, and how to move the Canvas in the words of the device in hand.
- **A delete left no Project open:** it names the deleted Project and adds a link to the Projects library. It stays until a Project opens.

## Sizes and input

The message is whole, never cut, at every width and in every language.
