# BeadsNeeded

How many beads of each color one Frame needs, in the one table every list of colors uses (BeadsTable card, ticket 1505).

- **Section:** a PanelSection whose heading carries the total only while folded, "978 · ≈ 10.6 g"; open, the table's Total row says it. On a Frame's sheet the Letters and Color counts switches stand at the end of the heading line (On the expanded sheet, below).
- **Bead order** (approved 2026-12-26, not yet in the app; ticket 1518): its switch stands beside Color counts wherever that is (BeadBoard card, Current row marks).
- **Weight:** count ÷ the Bead's beads per gram (a catalog field), rounded up to 0.1 g, always with one decimal ("1.0 g", never "0.41 g"; a single bead "0.1 g"). An unknown Bead shows no grams.
- **The Bead to buy (ticket 0974):** the first line of the body, under the header, in `meta` `muted`, names the Frame's Bead as the Layer settings summary does ("TOHO Cube 1.5mm"), with or without painted beads; none with no Frame.
- **Palette colors (ticket 0974):** when any row's color has no catalog code (a Palette or Custom color), one line under the rows, in `meta` `muted`, says "Palette colors, not bead codes". The reason is behind the header's Info button, after the weight's line: "Colors without a code are the Palette's own, picked on screen rather than from the Bead's color catalog, so no bead is named for them. A color picked from the color catalog shows its code here." The button is then named "About these counts" (and shows with an unknown Bead too); while every color has its code there is no line and the button explains the weight only.
- Numbers group thousands with a no-break space: "1 200".
- **One face of a Kaleidocycle (ticket 0876):** its counts are one face of four, so under the rows, in `meta` `muted`, "These counts are one face of 4. Whole piece: 3 612 · 15/0: 120", and an Info button named "What the counts cover": the piece's faces, a Frame for each other face, and that the whole piece also counts the beads that join the triangles. The whole piece is every face beaded like this one plus its joins' beads of the face's Bead; its 15/0s are another bead size, so they get their own count after a `·`, in the "Label: number" form.
- **The whole piece's lines (ticket 0877):** under that line, 4px down, one line each, in `meta` `muted`, the label left and the count right (tabular figures, grouped as the rows are): Triangles, Edge Beads, Hinge Beads, then the two 15/0 lines, each named with its size after a `·`: "Triangle Tips · 15/0", "Hinge Pins · 15/0". At Part size 9: 3 240, 288, 84, 72, 48 (the Kali Primer's pictures counted). No swatch and no weight: the join beads' colours are the beader's choice, and a 15/0 isn't the Frame's Bead.
- **A Star, front and back (ticket 0875):** its back is beaded as the face's mirror, so every count is the whole star (each face bead twice, the five tip beads once), and under the rows, in `meta` `muted`, "These counts are the whole star, front and back." No Info button.
- **Counts the Frame only (v16):** beads outside the Frame are not counted. With no Frame the panel keeps its header and says "Set Frame to count beads." (EmptyPanels).

**In the Frame settings popover (tickets 0555, 0852, 0932, 1222):** Beads needed is the popover's last part, after the size. Every color shows; the popover scrolls.
- **The weight's Info button (ticket 0852):** at the end of the Total row, shown while there is a weight, named "How the weight is worked out". Its Tooltip says the facts only, no advice: "An estimate, not an exact weight. It is bead count × about 0.0108 g per bead. The average is from the maker's beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish." The average is written with the language's decimal sign ("около 0,0108 г"). The beads per kg are TOHO's and Miyuki's published figures (TOHO's Beads Per Kg Chart, Miyuki's Size and Bead Count Data); TOHO Cube 1.5mm, which TOHO doesn't list, keeps seller listings' figure. It counts the Frame only, so it is absent with no Frame.

Hand-written from DESIGN.md §5.8; static rendition.

**On the expanded sheet (tickets 1497, 1505).** The same table on the sheet's own fill, under a heading in `control` `ink` with **Letters** and **Color counts** (ticket 1517; BeadBoard card) at its end, 16px apart. Where they don't fit beside the heading they take a line of their own under it, at its right end, and wrap there if they must. There is no Bead line, since the sheet's top line names the Bead.

- **Under a wide Frame** it runs across the sheet, side by side in as many blocks as fit, and scrolls where there are more rows than its room: a heading, two rows and the Total at least.
- **Beside a long Frame** (960px wide and over) it is one column, at least `--legend-column` (16rem), growing left as far as the first tool's icon.
- **Under 960px** it goes under a long Frame too.
- **On a phone** a scrolling line of discs and counts stands over the Tool pill in its place (MarginSheet card); a press on it opens the Frame tools sheet at the table.
