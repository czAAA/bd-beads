# HandDrawn

The Academy's drawing style: a fine-liner ink sketch over flat marker color, so its pictures look drawn by a hand,
not built from boxes. Used only in the Academy, for its illustrations: beads, thread, needle, hands, steps of
weaving and finishing. The first one is the stage path of "From pattern to piece" (four Delicas on a thread; Academy card).

Approved 2026-12-17 (ticket 1391). In the app since ticket 1394: the recipe's strokes in `src/academy/handDrawn.ts`, the
Delica in `HandDrawnDelica.vue`, which every later Academy drawing reuses; the stroke widths are the `--hand-drawn-*`
values.

## Where it goes and where it doesn't

- **Academy illustrations only.** Never in the editor, the exports, the Homepage or a panel. The Homepage dropped its
  drawn layer (Homepage card, Decoration), and that still holds.
- **A live demo is not an illustration.** A demo inside an Academy article shows the editor's own parts, exactly as
  they look in the editor (BeadBoard, ToolPill, MarginSheet...), never sketched. The sketch is for what the app
  doesn't draw: a bead seen from the side, thread, a needle, a clasp, hands, a woven piece.
- **Decoration, never the only carrier of meaning.** Every drawing is `aria-hidden`; the words beside it (a stage
  name, a step) say what it means.

## The recipe

An inline SVG, drawn at 1:1 in CSS px, in this order, back to front:

1. **Fill.** The subject's color, flat: no gradient, no shading. It sits off-register: shifted 1.4px right and 1.2px
   down from the ink, as marker laid under a pen line.
2. **Hatching** for the shadow side, away from the light (the lower curve of a bead): 4 to 6 short parallel strokes,
   1px, about 5px apart, leaning about 20° from vertical, each a little different in place and length, in
   `color-mix(in srgb, <fill> 35%, var(--bead-seam))`.
3. **Inner lines** that describe form (a Delica's two flat end rims): `ink`, 1.1px, 85% opacity, slightly curved,
   never ruler-straight.
4. **Gloss:** one short curved stroke near the top, 1.5px, `ink` (`muted` when the subject itself is `ink`-colored).
5. **Outline:** `ink`, 1.6px, round caps and joins. Drawn through the shape's key points, each nudged by up to ±0.6px,
   and smoothed into curves (Catmull-Rom as cubic Béziers). It doesn't close: it stops about 3.5px short of where it
   began. Two or three strokes overshoot the shape at the corners by 4 to 5px, as a quick pen does.

**Connecting lines** (thread, wire): one wavering line in `ink`, 1.3px, round caps, `vector-effect: non-scaling-stroke`,
with a gentle irregular wobble of 1 to 2px, never a ruler line. It passes behind the subjects, enters each through
its hole and leaves on the other side, and has loose tails of about 16px past the first and the last.

**No two the same.** Each drawing on a page has its own seed, so its outline wobbles its own way, and a tilt between
−3° and +3°. The seeds are fixed (the same page always draws the same), and a drawing is never stamped twice.

## Rules

- Colors: role tokens only (`ink`, `muted`, `bead-seam`, the subject's color such as `accent`, `accent-2`), and
  `color-mix()` of them. `ink` flips with the theme, so the sketch works in light, dark and high contrast without a
  second set.
- No motion, no glow, no drop shadow, no gradient fill. A drawing never animates.
- Proportions are true to the real thing: a Delica 11/0 seen from the side is a short cylinder a little taller
  than it is long (about 1.6 × 1.3 mm; drawn 38 × 46px in a 44 × 52px box with room for the pen), flat ends, soft
  corners.
- Strokes stay at these widths whatever the drawing's size: draw larger subjects with more points, not thicker lines.
