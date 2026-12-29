# PrintCover: the Cover page, the finished piece in color with its name (`src/rendering/coverPage.ts`, `coverPageLayout.ts`, `coverFooter.ts`)

The page a maker shows or sells the pattern with. It opens the PDF while the Export panel's **Cover page** switch is on, as at first, and it is the PNG (PngExport card). With the switch off the PDF opens on page 1. The rules it shares with every page are in [`printed-output.md`](../../printed-output.md).

## Look

Top to bottom:

- **Title block,** two columns on one bottom line. Left: the title in `ink`, large, two lines at most and then an ellipsis, over "by" and the maker's name in `muted`. Right: the piece's colors as plain squares edged in `line-strong`, most used first and a dozen at most, over the count of colors, beads and grams.
- **Tech line** under an `ink` rule: size, Bead and Estimated size. The caption has the Technique.
- **The board** (`print-board`) is as wide as the page inside its margins and fills the room down to the caption, never lower than `print-cover-board`. Nothing is on it but the piece.
- **Caption:** the technique word under the board, `accent-strong`.
- **The footer:** [The address](#the-address).

An empty name leaves out the title, an empty maker the "by" line.

## The piece

- **As it looks, not as it is read:** the light theme's bead with its own-color rim (BeadBoard card), where the charts use a flat one. No letters, rulers, lines or cross; an empty position is bare board.
- **Scaled to fill** the board inside `print-cover-pad`, with no smallest and no largest bead, and centred. It casts one soft shadow.
- **A pair of earrings** is two pieces, the second a step lower, as a product shot lays them.
- **Always in color,** whatever Black and white says.

## The address

The Cover page alone says where it was made, so anyone who holds the file or a printout can find the app. No other page carries the address, and nothing of it is on the board, the piece or the title block.

- **Left, a lockup:** the mark in `accent`, as tall as the three lines beside it: where it was made with the address, a one-line tag, the date and time. The address is never translated, and each line stays one line in every language.
- **Right:** the page number, then a QR code that ends on the margin. The code rises above the footer's top, clear of the board.
- **What the code holds:** the site's bare address, with no path, no language and no tracking. In the PDF the address and the whole code are links to it too, and both are drawing, not a picture.
- **Its look:** dark modules that touch in a row join into one round-ended strand, like strung beads, in `ink`; nothing joins downward. The corner squares are rounded, in `accent-strong`. It stands on white, with its full quiet zone.
- **The mark in its middle is as big as it can be.** It covers modules the code must repair, so the code has the highest error correction and a fixed mask, the one the mark damages least. A bigger mark would leave almost no repair.
- **It must scan** from paper and from a screen. There is no "scan to open": a QR code says that itself.
- **Turned down:** square or round beads for modules, a smaller mark, a ruled line under the name, the words beside the code.
