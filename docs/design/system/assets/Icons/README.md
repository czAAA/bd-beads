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

Ticket 324 added `pen-mode` (a tablet, a stylus and three square bead pixels under the nib: Pen mode) and `pen-mode-off` (the same with a slash through it: Mouse mode), the faces of the input mode toggle. The pixels are stroke-only squares (2.4, square caps), so the no-fill rule holds.

Ticket 455 added `reset` (a circular arrow, one 1.75 stroke plus its head): Reset progress.

Ticket 0457 added `move-frame` (four arrowheads on short arms round a bead at 2.6): the Frame's Move handle.

Ticket 413 added five for the Selection work. `piece` (the Piece tool) is a polygon of five bead corners, drawn at 3.2 so they read as the points you tap, joined by dashed bead edges (2.4, `0 4.09`), like Select's. `select-all` is Select's dashed bead square with the word "all" inside, drawn in strokes at 1.5 (a circle for the a and two stems), so it needs no font; the letters are small, so check them at 14 to 16px. `cut` is scissors: two ring handles and two crossing blades. `fill-selection` is Select's dashed bead square with a drop inside, the Selection bar's Fill, distinct from `fill`, the tool's bucket. `share` is an arrow leaving a rounded square. Frame (from Selection) reuses `frame` and Save keeps `save`.

Ticket 0474 added `row-highlight` (a rounded bar between two rules, one row picked out): the Progress bar's Row highlight toggle. Ticket 1299 slashed it (the row's bar broken by a stroke from bottom left to top right): the button is the same drawing in both states.

Ticket 0553 added four for the panels redesign. `coffee` (a cup with a handle and two steam strokes): Menu's Buy me a coffee row, the one icon drawn in `accent-strong` there. `external` (a short diagonal arrow): the trailing mark on a row that leaves the app (Source code, Buy me a coffee). `cloud` (a cloud with a check inside) and `cloud-off` (the same cloud with a slash): the Project panel's cloud save state, beside `save` (the floppy disk) for the local one.

Ticket 0686 redrew `fill` (the Fill tool) because early users didn't read it as a bucket: the tilted bucket and its paint line keep their shape, a wire handle (one 1.75 stroke) runs from outside the top edge to the middle, and the bead beside it is now a teardrop drop, one closed 1.75 stroke, since a bead reads as a bead rather than as paint.

Spec 0702 (2026-10-30) added four for Mirror. `mirror` (the Tool pill's Mirror tile) is a bead split by its axis: the set's dotted line (2.4, `0 4.5`, as Select and Piece draw theirs) down the middle, with a half-bead, one closed 1.75 stroke, on either side; it replaces the retired `mirror-horizontal`, `mirror-vertical` and `mirror-copy-mode`. `axis-left-right`, `axis-top-bottom` and `axis-centre` were the open Canvas's Axis and Radial-centre handles; since ticket 0750 they are the Mirror bar's Axis chips, Left–right, Top–bottom and Radial, drawn at 16px (18px on touch) (ContextBar card). Redrawn on 2026-11-01 (claude.ai canvas "Mirror mode icons", round 2, variant 1) so each shows what you draw and what the Mirror makes of it: the part you draw is solid ink, the part the Mirror copies is the same ink at `stroke-opacity` .35. `axis-left-right` is a level line with a head at each end, its left half solid and its right half faint; `axis-top-bottom` is the same upright, the top half solid; `axis-centre` is an asterisk of six rays from the centre, the two upper rays (the slice you draw) solid and the other four faint. The faint part is opacity, not a second colour, so the icons stay single-ink and follow `currentColor` on and off the chip.

Ticket 0757 added two for the Convert image Size step's chain between Width and Height. `link` is two open capsules end to end, a short bar across their meeting (a rounded stadium split in two, the halves joined): Width and Height linked. `unlink` is the same two halves drawn short and apart, with no bar: unlinked. One 1.75 stroke each, no bead, so they read at 16px.

Ticket 0778 added `arrow-left` and `arrow-right`, `arrow-up` turned a quarter (the same 15-unit shaft and 6-unit head): Convert image's Back and Next on its Progress bar, which move along the steps sideways, so they point the way the steps go (ProgressBar card).

Ticket 0790 added `reference-image`: the `image` picture (the same 17×15 frame, radius 2.5) with its edge dashed (2.4 on, 2.6 off), a lower, shorter hill and the bead sun: the Canvas strip's Reference image toggle. The dash is the Select tool's way of saying "not beads"; the picture inside stays solid so it reads at 18px.

Ticket 0829 made `palette` the Tool pill's colour swatch: there it is drawn at 28px with its body filled with the chosen colour (the one place an icon carries a fill, and the fill is the user's colour, not ink). The tile fills the file's first path and recolours its last, so `palette.svg` keeps that order: the body first, the dabs last.

Ticket 0862 added two for Convert image. `flip` is the picture turned over left to right: the set's dotted axis (2.4, `0 4.5`, as `mirror` draws it) between two right triangles, their upright sides along it and their slopes facing out, one 1.75 stroke each: the floating bar's Flip, icon only. `camera` is a rounded body (17 × 12.5, radius 2.5) with the viewfinder's hump on top, a round lens and the bead as its flash: the No picture row's Take photo, which had no icon.

Ticket 0883 added `convert-to-beads`: a small picture (a 9 × 9 frame, radius 2, with the `image` hill) at the top left, a curved arrow turning down from it, and four beads in a square at the bottom right (stroke 3.2, as `grid` draws them). The reference image's picture bar and its Convert popover's primary button: "this picture becomes beads". Chosen from seven drawn options on the ticket 0883 design canvas, because the bead grid alone read as Grid or Pattern, not as an action.

Ticket 0948 added `eye-off`: an eye (one closed 1.75 stroke, pointed at both ends, 17 wide), a ring for its pupil and the set's slash from corner to corner, as `cloud-off` and `pen-mode-off` draw theirs. The coffee screen's **No ads or tracking**: nothing watches what you do. It replaces `close` there, which read as Close.

Ticket 1009 added `picture-over-beads`: a picture (a 13.5 × 13 frame, radius 2.5, with a hill and the bead sun at 2.6) laid over a square of four beads at its lower left (stroke 3.2, as `grid` draws them) in the same ink at `stroke-opacity` .35, the faint part being what lies under, as the Mirror's axis icons draw theirs; one bead sits inside the picture's corner. The picture bar's Picture over the beads toggle (ReferenceImage card).

Ticket 1082 added one drawing per bead Type for the Canvas strip's Rotate canvas, chosen by the owner on 2026-11-18 (style A, Thread, from the design canvas "Rotate canvas icon by bead shape"): `rotate-canvas-round`, `rotate-canvas-delica` and `rotate-canvas-cube`. Each keeps the `rotate` arc and puts in the square's place the bead as the Canvas draws it (its proportions and its corners) with a thread out of both ends of its hole, and the same thread at `stroke-opacity` .35 where it passes inside the bead. The bead and its thread are the file's `<g data-turns>` group: the app turns that group by the Canvas's orientation about the bead's own centre, (9, 15), over the base duration, a press always a quarter further clockwise (from 270° on to a whole turn, never unwinding), a jump with reduced motion; the arc never turns. Upright, the thread runs left to right, the way the Bead is laid. The icon goes by the woven layer's Form factor, never its size or Brand. `rotate-canvas-cube` is the one icon with mitred corners (`stroke-linejoin="miter"` on its outline), the one exception to round joins, so it reads as square beside the Delica. A new Form factor adds its drawing here as `rotate-canvas-<id>`, in this style: its outline as the Canvas draws it, one thread per hole, the way its holes run; a test fails while a Form factor in the catalog has none. A Bead whose Form factor has no drawing (an unknown Bead, a file from a newer version) keeps `rotate-canvas`, which stays in the set for that.

Ticket 1357 (approved 2026-12-12, built by ticket 1360) gives the same drawings a second use: **Turn the grid 90°** on the converter's loupe rim, `rotate-canvas-<Form factor>` of the Bead being lined up, standing still (its `data-turns` group is not turned there). The picture's Turn 90° keeps `rotate`, so the two turns never share an icon. The group's attribute is written `data-turns=""` so each file is valid SVG on its own (a bare attribute is not XML, and a browser shows such a file blank as an image or a mask).

Ticket 1087 added two for signing in, placed by ticket 0078. `account` is a person: a round head (radius 3.75) over the arc of the shoulders, one 1.75 stroke each, no bead; it stands before the Menu's "Sign in" row and the signed-in email. `sign-out` is an open door frame (2.5 corners) with an arrow leaving it to the right: the Menu's "Sign out" row. Google's "G" on the Google button is not an icon of this set: it keeps Google's own four colors and lives with the button (SignIn card).

Ticket 1168 added two for the margin sheet's Expand the Frame, chosen by the owner on 2026-11-20 (variant A, from the design canvas "Expand Frame to the screen"). `expand-frame` is four arrows leaving the corners, each a diagonal from the middle with an L head at its corner, round the bead: Expand the Frame. `collapse-frame` is the same four turned in, their heads 5.5 in from the corners, round the bead: Back to the Canvas, the face the button shows while the Frame is expanded. One 1.75 stroke each plus the bead at 2.6.

Ticket 1175 added `mouse`: a mouse seen from above, a 11 × 18 rounded body (radius 5.5, the stroke 1.75) with its wheel a 3-long line near the top, centred. The coffee screen's **For computers and phones**, beside `pen-mode` and `keyboard`.

Ticket 1251 added `settings` (a gear: one 1.75 stroke round a small circle): the Row progress strip's settings button.

Ticket 1293 added `shelf`: two boards with a box and two beads on the upper one and a box and a bead on the lower: the Canvas strip's and the Radial toolbox's Shelf button. At the time distinct from `library`, which was then Add to Shelf (both redrawn by ticket 1294, below).

Ticket 1294 redrew `shelf` and `library` and added `add-to-shelf`, chosen by the owner on 2026-11-30 (design canvas "Shelf icon", shelf A, library 3d), so the Shelf and the Projects library share no silhouette. `shelf` is two books standing on a board with a third leaning on them. `add-to-shelf` is the same board and two upright books, the board cut short, with a plus above its end: the Selection bar's Add to Shelf, which used `library`. `library` is a card cabinet of two drawers, each with a handle (a rounded frame 16 × 17, radius 2.5): the Projects library. None carries the bead.

Ticket 1341 added `crop`: two offset corner brackets, one open to the lower right and one to the upper left, crossing like a crop tool's marks (one 1.75 stroke each, no bead). The Crop button by the Convert image picture's thumbnail, and the Reference image's Crop (ticket 1340). Distinct from `frame`, whose four lines cross as a grid.

Ticket 1385 added four for Install app. `install` is an arrow coming down onto a dock with the bead in it: the Menu's row. `apple-share` (a tray with an arrow up out of it), `add-to-home` (a rounded square with a plus) and `add-to-dock` (a window with its dock) stand for Apple's Share, Add to Home Screen and Add to Dock marks in the Subpanel's steps, drawn in the set's own line so they are recognised without shipping Apple's artwork. `share` stays the set's own arrow leaving a square.

Ticket 1393 added `academy`: a mortarboard (a flat diamond cap over a curved band, one 1.75 stroke each) with its tassel hanging from the right corner and ending in the bead at 2.6. The Menu's Help row **Academy**, which has no fit in the set before it (`info` stood in on the mockups and does not ship).

Ticket 1469 added `replace-color` (approved 2026-12-24, placed by tickets 1470 to 1473): two small rounded-square beads at opposite corners, one arrow from the upper bead to the right and one from the lower bead to the left, one 1.75 stroke each, no filled bead, so it reads at 16px. Chosen from seven drawn options ("Swap", with squarish beads). Replace color everywhere: Edit palette's line under the swatches (ticket 1480, approved 2026-12-25, not yet in the app; its swatches until then), Beads needed's and Colors used's Replace button, the Selection bar and the Radial toolbox (ReplaceColor card).
