# RadialToolbox: a ring of the twelve most used drawing actions, round the pointer (`src/components/tools/RadialToolbox.vue`, `HoldHairline.vue`, `src/domain/radialToolbox.ts`)

It changes tool or color without the travel to the Tool pill, which on a laptop can be most of the screen away. Every item runs the code its own control runs, so nothing is reachable only from the ring and nothing behaves differently in it. It has no settings. Why a ring, and what was turned down: ADR 0098.

## What it holds

Twelve items, each always in its place, so a tool's is learned once. Clockwise from the top left:

| Angle | Item | Angle | Item |
|---|---|---|---|
| 300° | Pick color from Canvas | 120° | Shelf |
| 330° | Recent 1 | 150° | Eraser |
| 0° | Recent 2 | 180° | Select |
| 30° | Recent 3 | 210° | Fill |
| 60° | Replace color | 240° | Paint |
| 90° | Redo | 270° | Undo |

- **Colors over the top, tools under,** both left to right in the Tool pill's order: the pill folded in two. The recents are the only items whose content changes, so they have to be read, and the top is in sight for both hands. Undo and Redo sit on the side their arrows point to.
- **It does not turn for a left hand:** each hand covers the two tools on its own side, and turning would only swap which two.
- **Left out on purpose:** Hand (two fingers, Space and the right button already move the Canvas), Piece and Mirror (rare, set up from the pill), Paste (already on after Copy or Cut) and zoom.
- **With a Selection under the press** the ring is the same: the Selection bar holds the Selection's actions.

## Look

- **The band:** one shape with a hole, `pill-thickness` across on `radial-radius`, in the Tool pill's material: `elevated`, `line` rims (`line-strong` in high contrast), `--elevation-float-filter`. Dividers part Undo and Redo from the arcs.
- **The hole is empty,** so the pressed bead stays in sight and a fingertip fits inside: every item starts beyond the finger. The pressed position keeps its hover outline while the ring is open, wherever the ring stands.
- **Icons only,** as in the pill, and no hotkey digits.
- **A tool is a tile, a color is round:** the tiles are the pill's; a recent is a round swatch (`--radial-swatch`) with an inset `field-line` ring, larger than the pill's, as the colors are the main thing here.
- **Pick this color** is the eyedropper with a round dot of the bead's color (`--radial-pick-dot`), ringed so a white or black bead shows on any theme.

## States

- **The active tool** has the pill's look, by the pill's rule: none while a color is being picked or in Mirror mode. **Hover** and **press** are the pill's, press one step stronger.
- **The name of the item under the pointer** stands over the ring in the Tooltip's bubble, at once, as the ring was asked for, with the hex of a color. A finger has no hover and sees none.
- **Off:** `faint`, no hover, `aria-disabled`, still named; a press does nothing and the ring stays. Undo and Redo with nothing to do, Replace color with no bead under the press.
- **A recent that does not exist yet** keeps its place as a dashed `line-strong` ring, off.
- **After a pick** the ring leaves with the picked tile in `press-fill`. Nothing else confirms it: the pill and the cursor have changed already.

## Behavior

- **Pick color from Canvas,** opened off a bead, does what the Palette's button does: arms the pick, or ends one that waits. It is never off.
- **Opened on a bead,** on the Canvas or in a Frame, it is **Pick this color** and takes that color at once. It is a press, not a toggle.
- **Replace color** opens the strip for the pressed bead's color, its scope the whole Project, with a Selection present too.
- **An Undo or Redo in the ring** that takes the bead away turns both back to their no-bead form.
- **Undo and Redo keep the ring open,** as they are often wanted several times. Everything else closes it.
- **A press in the hole or outside the band** closes it and does nothing else. Escape closes it too.
- **The press that opens the ring moves it when it is open:** it closes at the press and opens again there; moved or lifted early, it stays closed. That press is no tool's and no handle's.
- It closes when the Canvas turns read-only or the Project closes.

## Opening

- **A mouse or trackpad:** a right click on the Canvas. A right-button drag pans; the ring opens only if the button lifts without one. The browser's menu stays shut.
- **A finger or Pencil:** a still hold, lifted, with the pointer that draws. In Pen mode a finger never opens it, as a resting palm is a long, still touch; in Mouse mode the pen moves the Canvas and never does.
- **Where:** under any tool, on a bead or not, on the Canvas, a Frame or its margin. A press on a handle is the handle's. Not while the Canvas is read-only.
- **No key opens it:** every item has its own.
- **On the Homepage** only the tour's ghost opens it (Homepage card).

### The hold

One rule for every tool. A press is the tool's, and becomes the ring's only if it lifts after `--hold-duration` without ever having moved past the drag threshold (`src/domain/dragSlop.ts`).

- **Moved at any time,** it is the tool's drag. **Lifted sooner,** it is the tool's tap. **A second finger** makes it a pinch. So a maker can press, look whether the right bead is under the finger, then drag, and never lose the press to the ring.
- **Timed by the events' own times,** so a slow app changes nothing.
- **What is seen:** nothing for `--hold-quiet`, so a tap never shows it. Then an `ink` hairline closes round the point, where the ring's inner edge will be: lift now for the ring. Moving takes it away.
- **Nothing is left behind.** Paint, Eraser and Select start at the press and a lift that opens the ring drops that start: no bead, no Selection, no Undo step. Fill and the armed pick land at the lift, so a hold never flashes them. A Piece tap gives back the Selection it replaced.
- A still press never scrolls the Canvas at its edge.

## Placement

- **Centred on the press** wherever there is room. Near an edge it moves whole, by the least that keeps it and its name `float-edge` inside the screen; it never changes shape. The name slides along the top the same way.
- **In a shell that lives in a box** (the Homepage's demo) the box is its screen, and its zoom applies.
- **It lies over everything there,** at `z-popover`, never moving clear, and what is under it takes no press. The Canvas's zoom does not change its size.

## Motion

- **In:** the color popover's pop, over `duration-base`. **Out:** a fade over `--radial-out`. One thing moves at a time: the hairline finishes, then the ring comes in.
- **Reduced motion:** no hairline and no scale, a quick fade (`duration-fast`).

## Sizes and input

- **A slice** is an equal part of the turn round its tile, from the hole's edge outward, and no point belongs to two items. It holds a `touch-target` at its smallest. A press picks inside the band only.
- **On a phone** it only has to fit, which it does on the narrowest one.
- **How a maker learns it exists:** the Canvas hint (CanvasHint card), a row in Keyboard shortcuts and the Homepage's tour. The first-run welcome doesn't grow for it.

## Accessibility

- A `toolbar`, each item a button with the name its own control has, with the hex for a color, and `aria-pressed` on the active tool.
- Opened by a pointer, so focus stays where it was.
- It adds nothing a keyboard or screen reader lacks: every item is on the pill, the Canvas strip or the Palette.
