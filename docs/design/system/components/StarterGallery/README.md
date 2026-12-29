# StarterGallery: ready-made patterns to start from, each one Frame drawn at the size set (`src/components/project/StarterGallery.vue`, `StarterSetup.vue`, `StarterPicture.vue`)

Opened from New Project's Pick a starter, and from the Project panel's Frame from starter, which adds a Frame and never replaces one. Three Subpanels deep (MenuPanel card): the categories, a category's options, an option's setup. A small crumb in the header names the levels above.

What there is to pick, in its order, is data: `src/data/starters/`. Ranges, defaults and layouts are the domain's (`src/domain/starters.ts`, `src/domain/frameShape.ts`).

## Look

- **Card:** the picture on top, the caption under it: `elevated`, 1px `line-strong`, `radius-lg` (a picture card is a box, larger than a control). The picture's well is square on `surface`. Caption: the name (`control`), then in `meta` / `muted` how many options a category has, or an option's size and bead count, with ≈ where the count is an estimate.
- **Grid:** two columns at every width. A row's cards take the tallest caption's height; text wraps, nothing is cut.
- **Pictures** are the option's own design at its default size, in its Bead's own cell, fitted and never cropped. A category shows its best option; a pair of earrings shows both. A Ring lies across and a Band stands upright on its card, so the two read apart; in the setup both lie along the picture.
- **Setup's picture:** `--starter-picture-height` tall, on `surface`, redrawn as the settings change.

## The designs

- Each is drawn by a rule at any size (ADR 0108), so there is no choice between a design and an empty Frame: a maker who wants it empty uses Clear all beads.
- All share **one palette of four** Miyuki Delica codes; another Bead line takes its nearest colors. Four looks:
  - **Fox** (earrings): a black top with two dots, amber over brown, on its middle line; the black comes down the strands as a point, then brown to amber to crystal along each strand, so the bands follow the fringe. On a Looped fringe the colors go loop by loop, black innermost.
  - **Ombré** (shapes): amber in the middle to brown to black, with a crystal edge.
  - **Rings:** a black ground.
  - **Bands:** the same motifs on a brown ground.
- A strip repeats its motif along its length and splits what doesn't fit evenly at both ends, so the clasp meets.
- A Slanted fringe's second earring is the first's mirror image.
- **A shape stands as it is charted:** a point or a Star's arm up, in its picture, on the Canvas and in the exports, whatever the Canvas's turn. A Ring or a Band lies across the screen, as its picture shows. A Fringe earring stands as the Canvas shows its Technique. Rotate Frame turns it from there.

## States

- **Hover:** `hover-fill`, a `body` edge, the picture grown by `--starter-hover-scale`; in light a soft `elevation-1`.
- **Pressed:** `press-fill`, an `ink` edge, the picture at `--starter-press-scale`.
- **High contrast:** a 2px edge. With reduced motion the picture never scales.

## Behavior

### Setup

The two questions a stranger can answer, how wide and what wrist, and the answer she wants, how big and how many beads, come first; the rest waits folded.

1. The picture, and a shape's name with its Beta chip.
2. A stepper for each size, within its range, and nothing else: no chips. Its hint stands beside its label; a Ring size is EU (the inside round in mm), its hint the nearest US half size. A size that depends on another moves with it, so a V still reaches the edges and a top stays whole. When a Technique change moves the Width, a note says so, since the row that did it may be folded.
3. **Estimated size,** in the setup's own Bead and Technique, with the bead count. An earring gives one and the pair. A Star counts front and back, since its back is beaded as the mirror. A Kaleidocycle counts the one face the Frame holds, the whole piece and the small beads of its joins, with an Info button that says what the counts cover.
   - A Ring's length is the finger's round and a little more, because a woven ring runs small. A Band's is the wrist, measured snug, with ease, less the clasp.
4. **Beads and technique,** folded until opened, then kept on the device, its summary the values inside: Name, on New Project only, with the option's name as its placeholder; then the Frame's Layer settings, pre-filled from the Starter.
   - Only the Techniques the shape supports are offered. A shape laid by its size and Bead alone has no Technique settings, which would change nothing.
   - There is no Background: the Frame takes what a new Frame takes.
   - On New Project the Canvas copies these settings; on an open Project it keeps its own.
5. One primary button in the pinned footer: **Create Project**, or **Add Frame** on an open Project.

### Make

The Frame is put in place with its design, its colors join the Palette, and the panel closes. On an open Project it is one Undo step. Nothing in the Project records the Starter.

## Sizes and input

The panel's width at every size, so a phone keeps two columns with smaller pictures.

## Accessibility

- A grid is one Tab stop: arrows move along and between rows, Home and End go to the first and last card.
- Back and Escape go up one level and focus the card that opened it. A level is entered on its first card, the setup on its first field.
- A card's picture is decorative: its name and caption say it. The setup's picture is an image named for the option.
