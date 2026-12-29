# PrintCover

**In the app since ticket 1096**: the PDF's first page and the page Picture saves.

The **Cover page**: one A4 portrait page that shows the finished piece in color, with its name. It is the PDF's first page while the Export panel's **Cover page** switch is on (it is on at first), and it is what **Picture** saves. It is the page a maker shows or sells the pattern with; the chart and Beads needed start on the page after it. Signed off on the canvas "PDF export: cover page", look A (Gallery).

## The page

Inside a 10 mm margin on all four sides (`print-margin`), top to bottom. The title block and the tech line open the page, over the piece, as Page 1 opens on its title block (ticket 1141; until then they were under the board):

- **The title block**, at the top margin, in two columns that share a bottom line.
  - Left: the technique word (Instrument Serif italic 18, `accent-strong`), the title (the Frame's name, else the Project's; Inter 700 39, `ink`, tracked −0.02 em, at most two lines, then an ellipsis) and "by {Maker's name}" (Instrument Serif italic 17, `muted`), 1.6 mm apart.
  - Right: the piece's colors as a row of plain squares (5 mm, rounded as a letter swatch is, 1.6 mm apart), the most used first, twelve at most; under it one line in DM Mono 8 `muted`, the Total's words: "6 colors · 1 104 beads · ≈ 5.6 g".
- **The tech line**, 5.8 mm under the title block: a 1.5 px `ink` rule across the page, then Page 1's tech line without the technique word (DM Mono 8, `muted`): "48×23 · Miyuki Delica 11/0 · ≈ 7.7 × 3.0 cm".
- **The board**, 9.5 mm under the tech line: as wide as the page inside its margins and `print-cover-board` (186 mm) tall, filled `print-board`, its corners rounded as the overview's board is. Nothing else is on it but the piece.
- **The piece**: the framed Schema trimmed to its beads (ticket 1128): the rows and columns from the first bead to the last, before it is scaled; a Schema with no beads whole. Drawn as the app draws it in the light theme, in color: no Swatch letters, no rulers, no lines every 5 and 10, no Row progress fade. Turned as its Canvas is turned, so a cuff lies across as it is woven. Scaled to fill the board inside `print-cover-pad` (8 mm) on every side, with no smallest and no largest bead, and centred. It casts one soft shadow on the board: 2.6 mm down, 3.7 mm of blur, `ink` at 16%. An empty position is bare board, with no cross: the cover is a picture, not a chart. The tech line gives the trimmed size.
- **The footer**, Page 1's: the X1 mark, "openbeads" and the date and time on the left, the page number on the right ("1 / 2"). **Changed on the Cover page only: see "The address" below** (ticket 1233).

An empty name leaves out the title, an empty maker the "by" line. An unknown Bead shows no grams. No watermark: nothing is drawn over the piece.

## In the PDF

- The Cover page is the PDF's first page and counts as one: a piece that fitted one page is "1 / 2" and "2 / 2". Every page number after it moves on by one, and so does every page a page points at: the overview's pills ("part A · page 3") and a chart page's "Continues right on page 4".
- The Export panel's page count and File size estimate include it.
- It is a picture page at `print-dpi`, like the overview. The chart pages after it stay PDF drawing.
- The piece is drawn in the light theme's bead, its own-color rim and satin light (BeadBoard card), not the flat bead of the charts: the cover shows the piece as it looks, the charts are for reading.
- It is always in color, whatever **Black and white** says (PrintBlackAndWhite card).
- With the switch off the PDF opens on Page 1, as before.

## As the Picture

Picture saves (ticket 1096; PngExport card) this page as a PNG, at the Export quality's dpi (QualitySlider card), drawn by the same code as the PDF's. It is one file, whatever the piece's size and however many colors it has, and its footer reads "1 / 1". It is saved whether or not the Cover page switch is on: the switch is the PDF's. Its file name carries no option (ExportPanel card).

## The address: approved 2026-11-24 (ticket 1233), the footer redrawn 2026-12-26 (ticket 1522)

Signed off by the owner on 2026-11-24 (ticket 1232, canvas "PDF cover page: where the openbeads.com URL goes", option F) and, for the lockup and the code, on 2026-12-26 (ticket 1521, canvas "QR code on the PNG and PDF", layout "1 · Lockup" with code D2). The Cover page, and only the Cover page, says where it was made, so anyone holding the file or a printout can find the app. Page 1, the chart pages and the list pages keep the footer above ("openbeads" and no address).

Measures are on the A4 page. The bottom line is the page's height less `print-margin` (287.0 mm). The footer's top, which the board and the technique word close above, is 13.1 mm above it The board grows to fill the room the footer leaves, 6 mm clear of its top, never under `print-cover-board` (186 mm).

- **Left, a lockup**: the X1 mark in `accent` as tall as the three lines, its box 12.85 mm, its ink (10.7 mm wide) flush with the left margin, stroke 4.2 of its 48 box (the small mark file's); the box's top is 12.65 mm above the bottom line. The three lines share one left edge, 14 mm in from the margin, their baselines 8.9, 4.8 and 1.0 mm above the bottom line:
  1. "Made with **openbeads.com**", Inter 11 pt: "Made with" 400 `muted`, the address 600 `ink`;
  2. the tag: "Free bead pattern maker." (Inter 400 7.5 pt `muted`);
  3. the date and time (DM Mono 7 pt `muted`).
- **The code** is 18.2 mm square, its right edge on the right margin, its bottom 0.1 mm above the bottom line. It rises above the footer's top into the room under the technique word's line, 12 mm clear of the board.
- **The page number**: DM Mono 7 pt `muted`, on the date's line, 4 mm left of the code.
- **What it encodes**: exactly `https://openbeads.com`, in lower case: no path, no language, no tracking parameter. Version 3, level H (29 × 29 modules of 0.63 mm), because the logo covers part of it. The mask is always 1: with it the logo takes 6 of the 11 words each of the two blocks can repair, and no mask brings the worse block under 6. A bigger logo leaves almost no repair, so it is not made bigger. The quiet zone is four modules (2.5 mm), on white.
- **The code's look, "strung rows"**: dark modules side by side in a row join into one strand, 0.88 of a module tall with round ends, in `ink`; nothing joins downward. The corner squares are 7 × 7 modules with radius 2, `paper` 5 × 5 with radius 1.2, a bead 3 × 3 with radius 1, the squares and the bead in `accent-strong`. No "scan to open".
- **The logo in the middle**: the X1 mark in `accent`, 8 modules (5 mm) wide, centred, stroke 4.2 of 48. The cleared cells are the middle 9 × 9 modules less the first and last of the bottom row (79 cells). Strands end at the cleared cells.
- **PDF and PNG**: in the PDF the code and the logo are vector, and link annotations lie over "openbeads.com" and the whole code, both to `https://openbeads.com`. The PNG has no links. Picture saves the same footer (PngExport card), its page number "1 / 1". Both stay in color in Black and white.
- **Strings** (`src/i18n/<locale>/print.ts`): "Made with" / "Сделано в"; the tag / "Бесплатный редактор схем для бисера.". The address is never translated. The language is the app's, as the date's is.
- **Longest**: "Nov 24, 2026 · 14:35", "12 / 12", and the tag and "Made with" in every language each fit on one line.
- **Turned down**: square beads, round beads, a smaller logo, a ruled line under the name, the words beside the code.
- No watermark: the address is never on the board, the piece or the title block.

### Acceptance (address)

- [ ] The footer's left is the X1 mark as tall as the three lines, which share one left edge: "Made with openbeads.com" at 11 pt, the tag, the date and time.
- [ ] The code is 18.2 mm, strung rows with the mark in the middle, and the page number is 4 mm left of it.
- [ ] Scanning the code from a printout and from a screen opens `https://openbeads.com`; in the PDF the address and the whole code are links.
- [ ] Page 1, chart pages and list pages are unchanged; the Cover page still closes inside its margins.
- [ ] Picture saves the same footer; Black and white leaves it in color.

## Acceptance

- [x] With Cover page on, the PDF opens on the cover: the piece in color on the board, its technique word, title, maker, colors and tech line; the chart starts on the next page.
- [x] Every page number and every page a page points at counts the cover.
- [x] With Cover page off, the PDF is what it was before.
- [x] Picture saves the cover as one PNG file.
- [x] The cover is in color with Black and white on.

Hand-written from the signed-off canvas; static rendition.
