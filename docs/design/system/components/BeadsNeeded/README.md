# BeadsNeeded: how many beads of each color a Frame needs (`src/components/palette/BeadQuantities.vue`, `MarginBeadsNeeded.vue`)

A section with the BeadsTable card's table, in the ··· Frame popover, on the expanded sheet and in the phone's Frame tools sheet. It counts that Frame only; beads on the Canvas are not in it. With no Frame, or none of its beads placed, it keeps its header and says so.

- **Heading:** it carries the total only while folded, as the Total row says it when open.
- **The Bead to buy** is the first line, with or without placed beads. Sheets leave it out.
- **Weight:** the count by the Bead's beads per gram, rounded up to one decimal, always shown. A Bead with no known figure shows no grams. The Info button at the Total says how it is worked out, as facts with no advice: it is an estimate, the average is the maker's own figure or, where the maker gives none, from sellers' listings.
- **Colors with no code** (the Palette's own) have one line under the rows to say so, and the Info button says why no bead is named for them.
- **While its Replace color strip is open** the counts and their order stay as they were (ReplaceColor card).

## A Custom frame's whole piece

- **Kaleidocycle:** the Frame is one face of several, so a line under the rows gives the whole piece, with an Info button on what that covers. Under it a line each for the triangles and the beads that join them, those of another size named with it. No swatch and no weight: their color is the beader's choice.
- **Star:** its back is beaded as the face's mirror, so every count is the whole star, front and back, and a line says so.

## On the expanded sheet

- **Folding:** the heading folds the table. Folded at first, kept per device. Not on a phone.
- **Heading line:** **Letters**, **Color counts** and **Bead order** (BeadBoard card) at its end, on a line of their own under it where they don't fit.
- **Under a Frame** the section stands on Row progress and grows up to the Frame, or to the Tool pill under it. It runs across the sheet in as many blocks as fit, and scrolls where there are more rows than room, never shorter than two rows with the heading and Total.
- **Beside a long Frame** it is one column, at least `--legend-column` wide. When it goes under one: MarginSheet card.
- **On an iPad's expanded Frame** (approved 2027-01-02 (ticket 1561), not yet in the app: ticket 1562) the column beside a long Frame is 252px (13rem + 2 × `space-8`). The three switches stand one a line under the heading, names on the heading's left edge, switches in one column. Under a wide Frame they stay in the heading's line. Row progress joins it (approved 2027-01-02 (ticket 1564), not yet in the app: ticket 1566; MarginSheet card, Row progress on an expanded iPad).
- **On a phone** a line of discs and counts stands in its place; a press opens the Frame tools sheet at the table (MarginSheet card).
