# PngExport: the PNG, which is the Cover page as a picture (`src/rendering/projectExport.ts`, drawn by `coverPage.ts`)

One A4 page drawn by the same code as the PDF's Cover page (PrintCover card), so the two never differ. What it shares with the PDF is in [`printed-output.md`](../../printed-output.md).

- **One file, whatever the piece:** no size and no number of colors adds a page, and its footer says it is the only one.
- **Whatever the switches say:** it is saved with the Cover page switch off too, and always in color. The print switches are the PDF's; the cover has no chart, no letters and no empty positions for them to act on.
- **Its resolution** is the Export quality (QualitySlider card). A device that cannot hold a page of the quality asked for draws the next one down.
- **No links:** a picture can't carry them, so the QR code is the way to the app (PrintCover card, [The address](../PrintCover/README.md#the-address)).
- **No wide layout:** the page stays portrait for a wide piece.
- Once handed over, the saved-file toast names it, as for every file (Message card).
