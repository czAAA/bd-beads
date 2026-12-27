# Interaction and motion

How every control answers the pointer, the finger and the keyboard, and how things move.

## Interaction states

- **Hover** exists only with a mouse or trackpad (`@media (hover: hover)`). It is one step of fill: `--hover-fill` (`surface` in light, `elevated` in dark). Primary buttons go to `accent-hover` (lighter orange in light, keeping the dark label); fields and in-box buttons darken their border instead; tool tabs and segments brighten their text to `ink`; links underline; Saved Pattern thumbnails show their Remove ×.
- **Pressed** is one more step (`--press-fill`: `line` in light, `line-strong` in dark) plus a slight shrink (98% for buttons, 92–94% for swatches and Dock buttons) for `--duration-instant`. On touch it is the only feedback there is, so it is never skipped.
- **Focus** (`:focus-visible`, keyboard only) is the 2px `focus-ring` (neutral: `ink`, black in light and white in dark), just inside the control's edge (3px black in high contrast), so it never reads as the yellow or orange of "selected" (ADR 0075), on every interactive element; fields also take an `ink` border. It is never removed and never replaced by a colour change alone.
- **Disabled** is `faint` text and icons, no hover, no press, `cursor: not-allowed`; primary uses `accent-disabled-bg` / `accent-disabled-fg`. The reason is written nearby.
- **Selected** uses the colour of its kind: `accent-strong` for the active tool and the open Saved Pattern, the `ring` for swatches, an `ink` fill for segments and the theme toggle, `panel` for the Dock button whose sheet is open.
- **On the Pattern**: a hovered bead shows the 2px `bead-outline` (no colour chosen) or the chosen colour at 60% (Paint); under the Eraser the bead fades, its empty position at 60% over it, and an empty position shows nothing (BeadHover). The pointer is a bead-shaped marker over the board (90% of a bead less 1px, see BeadHover), grab while Space is held, grabbing while panning. Painting has no animation.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--duration-instant` | 80ms | Press feedback, bead hover |
| `--duration-fast` | 120ms | Hover and colour changes, tooltips |
| `--duration-base` | 200ms | Menus, popovers, toasts, modals, disclosure rows, the row marker (leaving: 150ms) |
| `--duration-slow` | 280ms | Sheets arriving (leaving: 200ms) |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | Arriving |
| `--ease-in` | cubic-bezier(.4,0,1,1) | Leaving |
| `--ease-standard` | cubic-bezier(.2,0,0,1) | Moving between places |

The motion tokens are CSS custom properties in `components/bundle.css`: the design-system format has no motion family.

- Only `transform` and `opacity` animate over the canvas: sheets, menus, toasts and modals move over it, and the drawing surface never resizes during an animation (ADR 0018). Height animates only inside the left column.
- Things arrive with `--ease-out` and leave with `--ease-in`, a little faster than they came. Nothing bounces or overshoots.
- Row done is the one motion on the Pattern, because it confirms the most repeated action: the finished pass's beads glint one after another, the current row's outline moves to the next pass and its ruler pill glides there, and the track grows with a spark riding its edge. The press that marks the last pass also plays Pattern done, once. Row progress, below, has every value. Approved 2026-12-26, not yet in the app (ticket 1519): Show the thread is a second motion on the Pattern, started only by a press.
- No motion for painting, the theme switch (colours change at once so the canvas redraws once) or zoom steps; pinch follows the fingers directly.
- The Homepage's rolling slogan and its What's inside tour are the motions that run by themselves, apart from Pattern done, which plays once after the press that marks the last pass. The tour (ticket 0797) is a ghost pointer moving over `--ghost-move` (840ms since ticket 0802, `ease-standard`) and pressing in the editor, each press a ripple over `--ghost-ripple` (840ms, `ease-out`), one thing at a time, each control it presses seen whole first (ticket 0819: it waits for the control to settle, scrolls it into view over 200–450ms, rests `--ghost-pause` (300ms) on one in a panel, and grows a Selection bead by bead over `--ghost-drag`, held `--ghost-drag-hold`); it plays only while its section is shown and the page is visible, stops while paused (Pause, ticket 0830) and for good once the beader presses Open editor from here, which leaves for the editor; the demo is only to watch, so nothing the beader does in it stops it (Homepage card, ticket 0879). Expand and Collapse change the demo's size at once, with no size animation: the drawing surface never resizes during one. The slogan plays once, on arrival (ticket 0925): "openbeads" holds `--slogan-hold` (1.2s), then the accent words roll down through the slot, each dropping in from above, in one pass over `--slogan-roll` (3.6s) with `--ease-standard`, `transform` only, and rest on "openbeads" for good (Homepage card). Its sections turn as the page scrolls (ticket 0739): the old one slides up `--section-shift` and fades as the next rises in, over `--section-turn` (600ms) on `--ease-standard`, a wheel or trackpad turning one section on its second scroll, the first leaning it (tickets 0784, 0793); once per device, a first-time visitor still on the first section after 1.5s sees it lift `--nudge-lift` and settle over `--nudge-length`, Next's arrow dipping with it, never under reduced motion; the free list's roll falls with a little bounce and rolls back up.
- **Grid's Step info demo** (ticket 1388) also runs by itself: it plays once each time the dialog opens, about 3.5s, one thing moving at a time (the cell settles onto a bead in the loupe, the loupe shrinks into the bead, the strip moves to the middle, the whole grid fades in), and rests on its last frame; Play again replays it. Under reduced motion it never plays: two stills stand side by side (ConvertImage card, Step info).
- Leaving the Homepage for the editor is the one motion between pages (ticket 0776): the Homepage's canvas box, its Canvas strip and its canvas marks stay while its content fades away (`--duration-base`), then the box grows into the editor's canvas box over `--homepage-opening` (450ms) with `--ease-standard` while the editor fades in. Snapshots move, never the drawing surface. The Homepage card says how; none under reduced motion.
- Toasts leave after 5s unless hovered or focused; errors stay until closed.
- **Reduced motion** (`prefers-reduced-motion: reduce`): nothing slides or scales. Sheets, menus and modals fade in 120ms, the row marker and the ruler pill jump, Rotate Frame jumps, the finished pass does not glint, the track spark does not flare, Pattern done does not play (the finished passes just show at full color), the loading beads stand still, the Homepage slogan stays on "openbeads", What's inside shows each row's end with no ghost, loop or Pause, its sections swap without sliding and its free list's roll appears without falling. Colour and opacity feedback stay.

## Radial toolbox

The RadialToolbox card has the whole design; this is how it answers and moves. The ring opens by a right click (ticket 1064) and by a still hold's lift (tickets 1065, 1268); a click or a tap picks.

- **A hold on the Canvas** with the pointer that draws opens the ring at its lift, if it never moved 8px and lasted `--hold-duration` (450ms), a little shorter than the long-press that shows a control's Tooltip (500ms). Past the bead the press paints at contact it shows nothing for `--hold-quiet` (300ms), so a tap never shows anything; then a hairline in `ink` is drawn once round the pressed point over the last 150ms, closes at 450ms to say "lift now for the ring" and stays while the press is still. A move of 8px at any time, before or after, is the tool's drag, and the hairline goes.
- **A hold leaves nothing behind:** what the press started is dropped as the first finger of a pinch is, and Fill lands at the lift.
- **The item under the pointer** takes the tile's hover look under a mouse, and its name shows over the ring at once, with no hover delay.
- **The ring arrives** over `--duration-base` with `--ease-out`, opacity and scale from 94%, after the hairline has finished: one thing moves at a time. It leaves over `--radial-out` (150ms) with `--ease-in`, the picked tile pressed. Nothing glows and nothing bounces.
- **Reduced motion:** no hairline and no scale; the ring fades in and out in 120ms.

## Open canvas and Frame (v16)

- **Moving the canvas** follows the pointer or the wheel directly, with no easing and no inertia of its own (the device's own scroll inertia is kept). Space + drag shows the grab cursor, and the grabbing cursor while dragging; the Hand tool shows its Tool pointer, `hand`, and `hand-grabbing` while dragging (`assets/Cursors/`, ticket 0542). A hovering Apple Pencil gets no CSS cursor from Safari, so the app draws the same Tool pointer (and the eyedropper's) at the Pencil's tip while it hovers: hidden on contact, lift, cancel and leave, the Hand's open hand for a Pencil that moves the canvas (Mouse mode), nothing over the Frame's margin or in Set Frame (ticket 546).
- **Zoom** (⌘ or Ctrl + wheel, pinch, ⌘ or Ctrl + plus, minus and 0, the strip's buttons) is Canvas zoom, the only zoom: Page zoom is locked (ADR 0034), so a pinch, double-tap or ⌘ or Ctrl + wheel that starts outside the canvas does nothing, and one that drifts onto it stays inert. It keeps the point under the pointer still. It stops at the 10% Zoom floor on every screen.
- **Set Frame:** the Frame follows the drag and snaps to whole beads with no animation; its size tag updates as it moves.
- **Bring into view** (the Project panel's Show this Frame) scrolls the canvas over `--duration-base` with `--ease-out`; under reduced motion it jumps.
- **Margin:** its dashed outline fades in over `--duration-fast` while the Frame is set, moved or resized and after a refused press, and out again; opacity only. Beads moved out of it appear in their new place with no travel animation.
- **Rotate Frame** (ticket 1016): the Frame is seen turning a quarter about its middle over `--frame-turn-duration` (150ms) with `--ease-standard`, a copy of it as it was drawn turning over the Frame drawn turned; the margin sheet and its band go to their new place at once, and a copy of the Rotate Frame button waits where it was pressed (MarginSheet card). Only a press plays it: Undo, Redo and opening a Project jump. Under reduced motion it jumps.
- **Rotate:** the Selection's beads turn at once, and the turned rectangle is the new Selection. Beads it covers are simply replaced, with no travel animation; the Message says how many and offers Undo.
- Rulers appear and hide at once. Nothing else on the Pattern animates: Row progress, below, is the only motion there.

## Row progress (ticket 0729)

Approved on the claude.ai design canvas "OpenBeads progress & done animations" (link on ticket 0729 in the private docs repo): variant 6 on the Row progress track, variant 7 on the keep-out margin. The values are in `components/bundle.css` and `src/styles/design-values.css`, the spark and Pattern done classes (`.bb-spark`, `.bb-pattern-done-*`) in `bundle.css`.

**Row done** (the button or its key, on the Frame's Row progress strip):

- **Glint:** each bead of the pass just finished is washed in `--row-glint` (white) from nothing to `--row-glint-peak` (55%) and back over `--row-glint-duration` (380ms, `--ease-out`), one bead after another in the order they are woven, `--row-glint-step` (24ms) apart, the step shortened so the whole pass starts within `--row-glint-span` (480ms). On peyote only the beads that pass adds glint; a Custom frame's pass glints in its Row order. Nothing runs along the line: no thread, no band. The canvas draws it, as opacity only.
- **Then the dimming:** the pass takes the finished look (BeadBoard card) after `--row-dim-delay` (520ms), so the glint shows at full color.
- **Marker:** the current row's outline moves to the next pass and the ruler pill glides along the ruler over `--duration-base` with `--ease-standard` (Rulers card).
- **Track spark:** a round `--spark-core` dot, `--spark-size` across (10px; `--spark-size-compact`, 8px, on the margin's 64px track), with a `--spark-glow` halo, rides the fill's leading edge, its tail of `--spark-tail` (70px; `--spark-tail-compact`, 24px) fading back along the fill. The fill grows over `--duration-base` (`--ease-standard`, `transform` only) and the dot rides with it, flaring to `--spark-flare` (2.2 times) and back over `--spark-flare-duration` (520ms) while its tail stretches. Back a row moves it back with no flare. On Row progress's track the dot rests unseen and shows only as it flares, fading with it, so the track has no handle to drag (ticket 0849). It is hidden before the first pass and stays at the end once every pass is done; nothing glows round the whole track.

**Pattern done:** `--pattern-done-delay` (450ms) after the press that marks the last pass, a layer over the Frame (inside its margin sheet) that takes no press and is hidden from screen readers plays:

1. **Firework:** three bursts in `--pattern-done-spark-1` to `--pattern-done-spark-4` (silver in dark), each ray with a `--pattern-done-glow` halo and a round head. Each burst opens with a flash at its core, a radial wash that grows and fades over 600ms. The first, at the Frame's centre, throws 20 long rays (900ms) and, from 160ms, 14 shorter ones (760ms); the second, `--pattern-done-burst-2` (420ms) later, up and to the left, and the third, `--pattern-done-burst-3` (760ms) later, up and to the right, each throw 14 short rays (760ms) and 10 shorter ones (620ms) 100ms after. The side bursts stand a third of the Frame's width out (290px at most) and a sixth of its height up. The rays fly out 150, 96 and 56 screen px, whatever the zoom, shrinking as they fade.
2. **Shimmer:** from `--pattern-done-shimmer-delay` (250ms) the finished passes fade from the finished look to full color over `--pattern-done-restore` (500ms) while one skewed band of `--pattern-done-shimmer-fill` sweeps across the Frame over `--pattern-done-shimmer` (1000ms, `--ease-standard`). They stay at full color while every pass is done; Back a row dims them again.
3. **Twinkle:** from `--pattern-done-stars-delay` (1100ms), 14 four-point stars (22px, every third 30px), in the same silvers with the `--pattern-done-glow` halo, light on beads spread across the Frame, `--pattern-done-star-step` (90ms) apart, each growing, turning 90° and fading over `--pattern-done-star` (900ms).

Pattern done is over in about 2.6s and leaves nothing behind. It plays only after a press that marks the last pass: never on opening a finished Project, on Undo or Redo, or when Row highlight is turned back on. Back a row, Reset progress, Undo, Remove Frame or leaving the Project stop it at once. It is never in exports. It moves by `transform` and `opacity` only, and nothing in it bounces.

**Themes:** dark is the approved look. Light swaps the silvers for pewter greys that read on the light Canvas colors, and the spark's halo for the orange of the light track. High contrast draws the firework and stars in `ink` with no halos and no shimmer, and the spark as a solid `ink` dot. Light and high contrast were checked on a canvas in ticket 0730 and kept as they are.

**Show the thread** (approved 2026-12-26, not yet in the app; ticket 1519):

- **A press on the needle** (BeadBoard card; a 44px target) runs it through the current row once, drawing the thread behind it: 2.5px `drawing-thread` with a dark case, square turns with 3.5px corners, at **240px a second** on screen (a 44-wide peyote row takes about 6.5s). It never starts by itself.
- **The way it goes** is the way the row is threaded. Peyote: along the hole of each new bead, out at its side, half a bead across, through the bead of the row before that sits between, and so on, out at the edge through the last one; an odd count's hanging bead gets a small loop round the edge and back through it. Brick stitch: up the first stack, down the second, then for each stack down, round, and up again; the ladder up and down in turn. Loom: across under the warps and back through the beads, ending inside the first bead.
- **When it is through it stays.** From the moment the needle leaves, a round button stands in its place (28px face, 44px target, `surface`, 1px `line-strong`, icon `reset`): **Clear the thread**. It, Escape, Row done, Back a row or any other change of the row puts the row back as it was, mid-run too.
- The stitch lines and the resting needle are not drawn meanwhile. Under reduced motion the whole thread shows at once, and stays the same way.

**Reduced motion:** no glint, no spark flare or tail, no firework, shimmer or stars. The pass takes the finished look at once, the marker and the ruler pill jump, and when the last pass is done the finished passes show at full color at once.

**As built (ticket 0730):**

- **The trigger** is the press: the Row progress flow records each press of Row done or Back a row that moves the pointer, and the Canvas plays from that record, so opening a Project, Undo, Redo and Reset progress play nothing.
- **On the canvas** a short frame loop runs while something moves and stops when nothing does. The glint is drawn on the overlay, over the pass's beads drawn again at full color until the dim delay; each bead's wash rises to the peak in the first 35% of its 380ms and falls back, each part eased out, as the prototype's keyframes. A second Row done while a glint plays keeps it going; Back a row ends it.
- **Full color once every pass is done** holds however the Project got there: a finished Project opens with its passes at full color. After the press that marks the last pass they keep the finished look until the shimmer starts, then the beads are drawn at full color under a copy of their dimmed drawing that fades out over `--pattern-done-restore` (opacity only; a pan or zoom meanwhile drops the copy).
- **Pattern done** plays until its last star ends, 1100 + 13 × 90 + 900 = 3170ms after it starts (3.6s after the press), so "about 2.6s" above is its firework and shimmer. The rays take the prototype's silvers per burst, every other ray 40ms later; the 14 stars light on the Frame's beads at the prototype's spots on its 16 × 10 Frame, scaled to the Frame's rows and columns. The four-point star is the prototype's path.
