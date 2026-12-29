# Printed output

The rules every export of a Frame or a Selection shares: the PDF and the PNG. The cards say what each page looks like: [Cover page](components/PrintCover/README.md), [page 1](components/PrintPage1/README.md), [chart pages](components/PrintChartPage/README.md), [strips](components/PrintStrips/README.md), [wide pieces](components/PrintWide/README.md), [Word chart](components/PrintWordChart/README.md), [Black and white](components/PrintBlackAndWhite/README.md), [PNG](components/PngExport/README.md). The buttons and switches are the [ExportPanel card](components/ExportPanel/README.md).

Sizes are the `print-*` tokens. The rest of a page's measures are constants beside the code that draws it.

## Look and feel

- **The chart comes first.** Page 1 shows the whole piece, as the working chart where it fits and as the overview of its parts where it does not. Everything else is small and sits round it, so the page works at the craft table.
- **The canvas, on paper.** The Cover page and the overview lay the piece on a pale rounded board (`print-board`), like the app's Canvas. A chart has no board fill, only a thin rim, so only beads take toner.
- **Open, with no watermarks.** Nothing is drawn behind or over the chart, the piece or the text: no maker's name in the background, no repeated mark, no signature on the beads. The files are meant to be shared.
- **Accent marks structure only:** the technique word, where chart parts meet, the part labels, the current part on the mini map, and the brand's mark off the chart pages. Text is `ink` or `muted`. A gray-only printer loses no information, as every charted bead carries its letter.
- **On every page:** the mark, "openbeads", the export's date and time, and the page number. The mark is small, in the footer, but on the Cover page.
- **Fonts:** Inter for text, DM Mono for numbers and meta, Instrument Serif italic for the technique word and the maker's name, loaded before anything is drawn. A chart's letters and numbers are Helvetica, which a PDF has built in.
- **Smallest type:** `print-letter`. Two things may go under it: a chart bead's Swatch letter, which scales with the bead, and a ruler number where the page's widest needs it.
- **Always the light theme,** in the app's language. Row progress and the marks of the current row never print.

## Pages

- **A4 portrait, always,** `print-margin` on all four sides, whatever the shape of the piece.
- **Order:** the Cover page, page 1, list pages for the colors page 1 has no room for, chart pages, Word chart pages. For most pieces the PDF ends at page 1.
- **Nothing is printed twice.** The Cover page holds no chart and no Beads needed, and no page repeats the facts or the bead list of page 1.
- **Every page counts,** the Cover page too, in the page number, in every page another page points at, and in the count and File size estimate the Export panel shows before the export.
- **Pictures and drawing:** a chart is PDF drawing, sharp at any zoom, over one picture of the page's translated words (ADR 0043). Every other page is a picture, but for the Cover page's QR code, which is drawing too. Pictures are lossless at `print-dpi`, or half of it where the device cannot hold such a page. Export quality sets the PNG alone (ADR 0076).

## Trimmed to the beads

- **What prints** is the rows and columns from the first bead to the last. Empty positions inside the drawing stay. A piece with no beads prints whole.
- **Everything follows the trimmed size:** the tech line, the plan of bead and pages, the rulers, the Word chart and the File size estimate. So a small piece on a large Frame prints larger.
- **A Custom frame** is trimmed to the rectangle round its beads. Its tech line keeps the shape's own size, and its Word chart writes whole rounds and rows.
- **The piece lies as its Frame is turned,** never as the Canvas is.

## Chart pages

These hold for every chart: whole on page 1, in strips there, or in parts on pages of their own.

- **One bead size per PDF,** the largest the plan allows, so any two pages can be read together. The plan is the PrintChartPage card's.
- **Letters always:** every bead carries its Swatch letter, in every Technique, whatever the Letters switch says. That switch adds and removes no page.
- **An empty position** has no letter and no fill, so it is never taken for a White bead, which has its border and letter. With Empty grid off, as at first, it is bare paper, or bare board on the overview. With it on, it has the chart's outline and a small `faint` cross. Beads look the same either way.
- **The ruler's numbers are the only ones.** Rows count in the order they are woven and columns from the left as seen (Rulers card), from the first of the trimmed chart; a part counts on from the part before it. The part labels, the "continues" line, the overview's cuts and the Word chart all use them, so a maker reads one number for a row on screen and on paper.
- **One size for every ruler number on a page:** the largest, up to `print-letter`, at which the page's widest number still fits. So numbers don't shrink at 10 or 100, and rows are never larger than columns. Every number is regular and `muted`; none is bold or left out of a chart.
- **Large beads** raises the smallest bead from `print-bead-min` to `print-bead-large`, at the cost of more pages.

## Beads and grams

- **Side by side:** every color and the Total show a count and a weight, because beads are bought by the gram. There is no "to buy" column and no count of tubes.
- **Rounded up** to one decimal, always shown, so a color never reads lighter than it weighs. The Total is worked out from the total count, not from the rounded rows. The app's own table shows the same figures (BeadsNeeded card).
- **The grams note** says the beads per gram it used and suggests a spare. The spare is advice for paper alone.
- **A Bead with no known weight** shows no grams and no note.

## The maker's name

- It is the Project's own optional name (NameOnExports card, ADR 0060), printed as information: under the title of the Cover page and of page 1, and in the header of chart and Word chart pages.
- Left empty, every export leaves it out, with the word before it.
- A header cuts a long name with an ellipsis; a title block gives it a line of its own.

The title is the Frame's name, else the Project's. The Bead's name is never the title.

## File names

- **The made name:** the Frame's name, else the Project's; then the maker's; then the Technique with only the settings that differ from its usual ones. The PDF adds a word for each print switch that is on, in the panel's order. The words are in the app's language.
- **A Selection's export** has the word for "part" in the Frame's place.
- **The PNG** takes no switch's word, as no switch changes it.
- **The Project file** has the Project's name and the maker's, no Frame's: it holds every Frame.
- Each part is made safe for a file system, and left out when that leaves nothing.
- A name typed in the Export panel stands in its place, with nothing added.
