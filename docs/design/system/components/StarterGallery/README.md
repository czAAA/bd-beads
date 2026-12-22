# StarterGallery

The Starter gallery: ready-made patterns, each putting one Frame in place with its design drawn at the size set (ADR 0108, ticket 1336). It opens from New Project's **Pick a starter** and from the Project panel's Frames section: **Frame from starter**, which adds a new Frame, one of up to four (ticket 1222; Replace Frame is retired: Remove Frame, then add), in the panel's subpanels: step 1 the categories, step 2 a category's options, then one option's setup. (Spec 0590, ticket 0595; design canvas link on ticket 0595 in the private docs repo.)

Built by ticket 0596 (step 1, the Shapes and the setup) and ticket 0597 (Earrings, Rings and Bands).

## The levels

All three are subpanels (MenuPanel card): the header is the Back icon button and the level's title in `title`, with a `meta` crumb at the right ("starter", "starter · shapes"). The body scrolls under the pinned header.

- The crumb names the levels above: none on step 1, "starter" on step 2, "starter · shapes" on a setup.
- **Step 1, Starter.** A lead line, "Each Starter is a design for one Frame, drawn at the size you set.", then four category cards: **Shapes** ("5 shapes"), **Earrings** ("7 earrings"), **Rings** ("4 motifs"), **Bands** ("4 motifs").
- **Step 2, the options.** The category's name as the title, a lead line, then one card per option:
  - Shapes: Triangle, Warped Square, Kite, Star, Kaleidocycle (Medallion later).
  - Earrings: Straight fringe, V fringe, Long V, Looped fringe, Diamond top, Slanted fringe, Arrowhead top.
  - Rings and Bands: Stripes, Chevrons, Diamonds, Plaid.
- **Setup.** One level deeper, under the option's name: its picture, its settings and the footer (Setup, below).

## Card

- A `button` with the picture on top and the caption under it: `elevated` fill, 1px `line-strong` edge, `radius-lg` (16px: a picture card is a box, larger than the 12px `radius-md` of controls), no padding round the picture.
- **Picture well:** square, as wide as the column, `surface` fill, a 1px `line` under it. The column is the panel's width less two 16px gutters and the 12px gap: 173px in a 390px phone, 236px in the 520px desktop panel.
- **Caption:** padding 10 12 12, 2px between lines. The name in `control`, `ink`. On a step 2 card, two `meta` lines in `muted`: the size it is drawn at ("10 rounds", "part size 5", "7 wide · eu 54", "11 wide · wrist 16 cm") and its bead count ("165 beads", "88 beads each", "≈ 125 beads": ≈ where the count is an estimate). The Kaleidocycle's card has a third line between them, "one face of 4: 6 of 24 triangles", and counts the face, "810 beads a face" (ticket 0876). A step 1 card has one `meta` line, the count of options.
- **Grid:** two columns at every width, 12px gap. The cards in a row take the tallest caption's height; text wraps, nothing is cut.
- **States:** hover `hover-fill` with a `body` edge, the picture scaling to 1.04 (`duration-base`, `ease-out`), and in light a soft shadow (`elevation-1`, 0 4px 12px; none in dark); pressed `press-fill` with an `ink` edge, the picture at 0.97; keyboard focus the 2px `focus-ring` just inside the edge. Dark: no shadow, the cards on `elevated` over the panel, the pictures' wells on `surface`, and the theme's `accent` (neon yellow) on the pressed chip, segment and footer button. High contrast: 2px `line-strong` edge, 3px focus ring. With reduced motion the picture does not scale.
- **Keyboard:** each grid is one Tab stop with a roving tabindex: the arrows move along a row and between rows, Home and End go to the first and last card, Enter or Space opens its level.
- The picture is decorative (`aria-hidden`); the card's name is its accessible name, its caption its description.

## Pictures

Each picture is the option's pattern drawn at its default size by its generator rule (ADR 0108, ticket 1336), by the Project renderer in the Bead's own cell, fitted to its well with 7% padding and never cropped. Every Starter draws in one palette of four Miyuki Delica 11/0 codes: DB310 black, DB1221 brown, DB233 amber, DB741 crystal; on another Bead line each is that catalog's nearest color. Four looks, signed off on 2026-12-08 (their rules and numbers are in ticket 1336's "Signed-off looks"):

- **Fox** (Fringe earrings): a black top with two round dots, amber over brown, on its middle line; the black carried down the strands as a point, then an ombré brown to amber to crystal along each strand, so a V's bands follow the V. On a Looped fringe the ombré goes loop by loop, black on the innermost through brown and amber to crystal on the outermost (ticket 1436). A Diamond top's dots are placed over the whole diamond, amber above its widest row and brown below (ticket 1433). An Arrowhead top's are placed over its whole top, Lower rows included, and its black point is as wide as its fringe, not its Width (ticket 1434). A Slanted fringe's black point and bands go by each strand's own length, so they slant with its ends, and its second earring is the first's reflection, bead for bead (ticket 1432).
- **Ombré** (every Shape): amber at the middle to brown to black, the blends a 2×2 checker, a crystal edge on the last round; a Kaleidocycle turns the three colors a step each triangle.
- **Rings** (Stripes, Chevrons, Diamonds, Plaid): a black ground, amber body, crystal light, brown accent.
- **Bands**: the same four motifs on a brown ground, black accent.

A strip repeats its motif along the length, the part that does not fit split evenly at both ends, so the clasp meets. A category card shows its best option: the Star, a pair of V fringe earrings, a Ring and a Band.

How each kind lays its Beads (these are also the Frame shapes' layouts and counts, spec 0590):

| Kind | Size setting | Layout | Beads |
| --- | --- | --- | --- |
| Triangle | Rounds *n* (design 10) | Three wedges, one per side, each Bead pointing straight in from its side. A wedge's row *d*, half a Bead in from the side, holds *n* − *d* Beads on every other column, so rows stagger and every column starts at the side; about 2.3 columns stay empty at each corner, where the rows step in along the seams to the centre. | 3*n*(*n* + 1) / 2, so 165 |
| Warped Square | Rounds *n* (design 8) | An X of four wings, Beads pointing at the centre; every column starts at a seam diagonal, so the outer edges step and the notches between the wings stay open. Bead *k* in from the seam on column *j* is in round \|*j*\| + 2*k* + 1. | 2*n*(*n* + 1), so 144 |
| Kite | Rows *n* from the point (design 21) | Two flat peyote wings on a herringbone spine, point up (ticket 0874): row *r* is the spine pair and ⌈*r* / 2⌉ − 1 Beads a wing out from it, so the wings lean at about 58° and the Kite is about as wide as it is tall (117° at the top, 63° at the bottom). The design is chevrons of two rows each inside a blue edge, a gold spine down the middle. | 2⌈*r* / 2⌉ a row: 128, 242, 480 at 15, 21, 30 rows |
| Star | Part size *n*, rounds a square (design 5) | Five arms, one up, each a ridge row of *n* Beads along its middle with rows of one fewer either side (1 … *n* … 1), as the Star Frame shape lays them (ticket 0875): five Warped Squares, each centred on a notch between two arms, its rounds the rows nested round that notch and its partial last round an arm's ridge. Coloured by round, a chevron round each notch, the ridges blue with gold tips. | The whole star, front and back: 5(2*n*² − 1), so 245; the face shows 5*n*², 125 |
| Kaleidocycle | Part size *n*, rounds a triangle (design 9, the least that folds well) | Six Triangles of *n* rounds round a small hexagonal hole, each beaded from its own centre. | 9*n*(*n* + 1), so 810 for this face, one of the piece's four; the whole piece 36*n*(*n* + 1), so 3 240 (ticket 0876) |
| Fringe earring | Width, Top rows, Fringe length; in a V or a Slanted fringe, Fringe step; in a Looped fringe, Loop drop for Fringe length; in an Arrowhead top, Lower rows | A brick-stitch top worked up from its base row, one Bead shorter a row (a block of Drop rows) to one Bead (ticket 1336), and one strand under each base Bead. Fringe length is the longest strand; a V shortens by Fringe step a strand out from the middle (ticket 1431), and a changed Width moves Fringe length with it, so the V still reaches the edges (ticket 0816). Straight or V is the Starter's own, chosen on this page. The Long V is a V with a 2-drop top cut off three Beads wide. A Looped fringe (ticket 1436) hangs nested loops: the outermost joins the first base Bead to the last, the next the second to the last but one, and so on in, filling a half circle a Bead apart, each Bead turned to follow its loop and each loop as many Beads as fit; an odd Width's middle Bead hangs one short strand; Loop drop is the Beads hanging straight on each side before the curve. A Diamond top (ticket 1433) narrows to a point again under its widest row, and each strand starts under the lowest Bead of its column, so the fringe begins in a V notch: Fringe length is the middle strand's, a changed Width keeps the diamond whole and the outer strands' length, and Top rows cuts the upper point alone. A Slanted fringe (ticket 1432) grows by Fringe step from each strand to the next, longest on its right, its ends one diagonal; a pair's second earring is its mirror image, longest on its left, and a changed Width moves Fringe length a Fringe step for each strand gained or lost, so the shortest strand keeps its length. An Arrowhead top (ticket 1434) narrows for its Lower rows under its widest row to a level base, a V's strands hanging under that base and none under the shoulders; Width stays the widest row's, and a changed Lower rows moves Fringe length as a changed Width does. | Top plus strands |
| Ring, Band | Width (design 7 and 11) and the product size | A strip woven across its width (ticket 0832): the thread runs across it, so in peyote it is its length in rows and its width in columns (a 54 mm Ring 7 wide is 36 long), on a Canvas turned the quarter a peyote Project starts with, the beads on their sides. Peyote rolled out flat, a section of it. On its card a Ring lies across and a Band stands upright, so the two read apart; both lie along the setup's picture. | Setup, below |

## Setup

In order, in the body:

1. The picture: 280px tall, the panel's width, `surface`, 1px `line-strong`, `radius-lg`. It updates as the settings change; it is `role="img"` named "{option}, with design".
2. The option's settings, each under its `label`, with its unit at the right in `meta`:
   - A size is one Stepper (`field-height`) within its range, and nothing else: no chips, no choices (ticket 1336). A Ring size's hint beside its label shows the US size read-only, "≈ US 7".
3. **Estimated size**, in the setup's Bead and Technique, in a `surface` box, `radius-lg`, its value in DM Mono `control` at the right; under it, right-aligned in `meta`, the bead count and, for a Ring or Band, its rows. A Kaleidocycle's line is "one face of 4: 6 of 24 triangles · 810 beads a face · 3 240 for the whole piece", with an Info button at its end saying what the counts cover (ticket 0876). A Star's count is the whole star, its back beaded as the face's mirror: "245 beads, front and back", on its card too (ticket 0875).
4. **Beads and technique** (ticket 0952): one PanelSection row (MenuPanel card), folded until it is opened, then kept open or shut on the device like the panel's sections, its summary the values inside: the Name typed, the Technique and the Bead, "Peyote · Miyuki Delica 11/0". The two questions a stranger can answer, how wide and what wrist, and the answer she wants, how big and how many beads, come first; these wait for whoever knows them. Inside, in order:
   - **Name**, on New Project only, optional, with the option's name as its placeholder.
   - The Frame's **Layer settings** (LayerSettings card; ADR 0079, ticket 0671), on New Project and on an open Project alike, pre-filled from the Starter: its Weave (the manifest's one Technique, and on a Frame shape only the Techniques that shape supports), and Delica 11/0, with no Background control (the Frame takes what a new Frame takes; on New Project the device's start). Each can be changed; the shape's sizes stay in the setup's own rows above, so the section shows no shape settings. A shape laid by its size and Bead alone (Triangle, Warped Square, Kite, Star, Kaleidocycle) offers its Technique without Drop, which would change nothing on it (ticket 0872); a Fringe earring, a Ring and a Band offer Drop. On an open Project they set the Frame alone and the Canvas keeps its own; on New Project the Canvas copies them. 
5. The pinned footer (MenuPanel card): one primary button, 44px, the full width: **Create Project** on New Project, **Add Frame** on an open Project without a Frame, **Replace Frame** when it has one.

Settings and sizes by option (Delica 11/0: 1.6 mm by 1.3 mm; peyote rows 0.8 mm apart):

| Option | Settings (start) | Range | Estimated size |
| --- | --- | --- | --- |
| Triangle, Warped Square | Rounds, from the centre (10; 8) | 2 to 140; 2 to 121 | Its width × height in cm |
| Kite | Rows, from the point (21) | 4 to 243 | Width × height |
| Star | Part size, rounds a part (5) | 2 to 77 | Width × height |
| Kaleidocycle | Part size, rounds a triangle (9) | 3 to 57 | Width × height |
| Fringe earrings | Width, Beads in the widest row (7; Long V 11); Top rows, narrowing upward to one Bead (7, a whole point; Long V 18 in 2-drop, 3 Beads on top); Fringe length, the longest strand (12 for V, 10 straight, 48 Long V); in a V, Fringe step, Beads longer toward the middle (2; Long V 4); Looped fringe: Width 10, Top rows 10 and Loop drop, Beads straight before the curve (0); Diamond top: Width 9, Top rows 9, Fringe length, the middle strand (57), Fringe step 2; Slanted fringe: Width 10, Top rows 10, Fringe length 95, Fringe step, Beads longer strand by strand (3); Arrowhead top: Width 17, Top rows 17, Lower rows, narrowing downward (4), Fringe length 66, Fringe step 3 | Width 3 to 75 (a Diamond top's 75 over its Drop in brick stitch, a note saying so; an Arrowhead top's from 5); Top rows 3 to the point's height, 75 at most (+ at the point grows the Width a stitch); Fringe length 4 to 200; Fringe step 1 to 6; Loop drop 0 to 100; Lower rows 1 to where 3 strands are left, 75 at most | One earring's width × height; the count "88 beads each · 176 for the pair" |
| Ring | Width, Beads (7); Ring size, EU (54) | 3 to 15; EU 44 to 76 | "ø 17.2 mm inside · 9.1 mm wide"; rows round the middle of the band, 4 mm longer than the finger, because a woven ring runs small: "72 rows round" |
| Band | Width, Beads (11); Wrist, cm measured snug (16) | 3 to 25; 12 to 24 | Wrist plus 1.5 cm of ease, less 1.5 cm for the clasp: "1.4 × 16.0 cm"; "200 rows · 1.5 cm left for the clasp" |

EU ring sizes are the inside circumference in mm; the US hint is worked out from it to the half size (US 7 is 54 mm). A Ring or Band's count is Width × rows / 2, an estimate.

**Any size.** The design is drawn by its rule at whatever size is set, so there is no Use design or Start empty, no Note and no empty Frame to explain: a maker who wants it empty uses Delete all. A Ring or Band's length is always the one worked out from Ring size or Wrist and the Bead.

**Make.** Create Project, Add Frame or Replace Frame put the Frame of that kind and size in place, in the Layer settings chosen, with its design drawn in the palette's codes (they join the Palette in the catalog's section), and close the panel. Nothing in the Project records the Starter. A Ring or Band is laid as its Technique works a strip (ticket 0832): peyote and loom along its length, the thread across it, so a New Project's Canvas starts turned a quarter and the strip lies across the screen; brick stitch, peyote turned a quarter, with its rows along the strip on a Canvas not turned. On an open Project the Canvas stays as it is, and Add Frame turns the Frame instead (Rotate Frame's turn, less the Table's own turn) so the strip lies across the screen as its picture shows, whatever the Table turn. A shape stands as it is charted (ticket 0872): the Triangle's point up, the Kite's point at the top, a Star arm up, a Kaleidocycle triangle at the top, in its picture, on the Canvas and in the exports. A New Project's Canvas starts upright for it, whatever its Technique starts at, and on an open Project Add Frame or Replace Frame turns the Frame so it stands so; Rotate Frame turns it from there. A Fringe earring stands as the Canvas shows its Technique. Replace Frame asks first when the Frame holds beads (ConfirmDialogs card: "Replace Frame?", "The Frame's beads will be removed with it. This can be undone.", Cancel first and focused, Replace Frame primary) and is one Undo step.

## Back, Escape and focus

- Back and Escape go up one level at a time; focus lands on the card or row that opened the level. A level is entered on its first card, or the setup on its first field.
- From New Project: setup → Shapes (focus on the option's card) → Starter (on the category's card) → New Project (on Pick a starter) → the Menu list, or closed when New Project was the view the panel opened on.
- From the Project panel: up to the Project panel, focus on the row that opened Starter; Escape there closes the panel and focus goes to the Project button.
- The panel is a `dialog` while a level shows and Tab stays inside it. In an open Bead picker, Escape closes the picker only; in the Replace Frame question it is Cancel. Closing the panel resets it to its root and drops the setup.

## Panel width

On desktop and tablet the panel is `panel-width`, 520px (585px at the app's 18px root; ticket 0598, for every panel), as the canvas draws it, so the two columns of cards get 236px pictures. On a phone the panel stays the screen less its 8px gutters, so the cards' column is 173px at 390px and 157px at 360px.
