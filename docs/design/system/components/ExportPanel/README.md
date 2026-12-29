# ExportPanel: the panel that exports a Frame, a Selection or the whole Project (`src/components/canvas/ExportPanel.vue`, `ExportRows.vue`, `ExportSection.vue`)

So a finished drawing is exported without opening anything else. What comes out is [`printed-output.md`](../../printed-output.md) and the cards it lists. The shell, the ways to close and the keyboard are every panel's (MenuPanel card).

## Where it opens

One component with the same rows from every door. Only where it hangs and what it exports differ.

- **The Canvas strip's Export button** (CanvasStrip card), its last: there with a Project open, with or without a Frame. Its panel exports the Frame last edited, or the whole Project's file.
- **A Frame's sheet** (MarginSheet card) and **the Project panel's Export this Frame…**: that Frame alone.
- **The Selection bar** (ContextBar card): the Selection alone.

The Project panel's Export settings show Name on exports and the settings below, with no export button (ProjectPanel card).

It hangs under its button (the bar's **…** where the bar folded the button away) with right edges aligned, or above it where the room below is short; `--panel-width-small` wide. The button is lit while the panel is open and closes it when pressed again.

## Look

- **Title line:** the panel's name as a `muted` label. Where the strip may show no name the Project's follows, cut on one line. For a Selection it says instead that the Selection is exported, and its size.
- **Frame:** with more than one Frame, a `secondary` MenuButton to choose which. It starts on the Frame the panel was opened for, else on the last edited.
- **The files,** one row of equal buttons, each with its icon and word:
  1. **PNG** and 2. **PDF,** `accent-2`, so they read as buttons without taking the one accent. The Tooltip says what the file gives, its estimated size and its files or pages (QualitySlider card), and the accessible name says both.
  3. **Motif,** `accent-2`: these beads as a small `.openbeads` file, for another Shelf or to open as a Project.
  4. **File,** `primary`, in the strip's panel only: the whole Project, every Frame. It is the Save action itself (ADR 0090, SaveReminder card), not a second way to save.
- **Beta chip** on PNG and PDF while the Frame is a Custom frame in beta. On a narrow row the icon gives way to the chip.
- **Saves as,** then **Name on exports** (NameOnExports card), alike: a small label, the value in `ink` cut on one line with the whole text in a Tooltip, and a pencil.
- **Export settings,** a fold, closed at first and then kept on the device: Export quality (QualitySlider card) and the print switches.

## The print switches

A PanelSwitchRow each, with what it does behind its Info button. In order:

1. **Cover page:** on at first, the others off (PrintCover card).
2. **Black and white** (PrintBlackAndWhite card).
3. **Empty grid:** marks empty positions. It adds no page.
4. **Large beads:** charts in bigger beads on more pages.
5. **Word chart:** its pages after the chart (PrintWordChart card).

- **Kept on the device,** not with the Project, so the next export of any Project has them.
- **Large beads shows only where it acts:** where the plan without it prints a bead under `print-bead-large`. On any other piece it is not there, rather than greyed. Hidden, it keeps its state but acts as off, in the pages and in the file name. It waits for the print code to load.
- **They act on the PDF alone:** the PNG is the Cover page whatever they say (PngExport card).
- **The page count and Saves as follow at once** with any switch, the Frame and its colors. The count is the PDF's own, so it is what its footers print.
- **No other print setting,** no paper, margins, overlap or symbols: those belong to pattern sellers' tools. Letters stays with the Frame.

## Saves as

- The name as it will be saved, without an extension, as it serves both PNG and PDF. It shows the PDF's, with a word for each switch that is on; the PNG leaves those words out.
- **Its pencil** names this export (TextField card). A typed name is kept as typed for both files, but for the signs a file name can't hold and any extension, and no switch adds to it. Emptied, the made name comes back.
- It is forgotten once the panel closes. File and Motif don't take it.

## With no Frame

A picture and a chart need a Frame, so there is no PNG, PDF, Motif or settings. From the top:

1. **Export Project file,** `primary` and full width: it needs no Frame.
2. A `muted` line that says to set a Frame.
3. **Fit a Frame to the drawing** (`frame` icon; `fit` is the zoom's alone): the one-tap way. The panel stays and shows the files at once. While nothing is drawn it is last, disabled with its reason.
4. **Drag a Frame** and **Select a Piece to make a Frame:** the panel closes, the tool is picked and a notice says what to do and how to cancel. Once the Frame is set the panel comes back. Cancelled, it stays shut.

## A Selection's export

- **Any Selection,** on the Canvas or in a Frame, with or without a Frame. A Piece takes only its own beads; a Selection over a Frame's edge takes only its own layer, as Copy does. Not on a Custom frame: the bar's button is disabled with its reason.
- **Its numbers:** in a Frame it keeps the Frame's row and ruler numbers, so a part reads as the full chart does. On the Canvas it counts from 1.
- **Whole stitches:** on peyote and brick stitch the rectangle grows outward as Frame from Selection does, with no word about it; the added positions are empty.
- **It stays open** while the Selection is moved or resized, its count and name following, and closes when the Selection is dropped or the tool changes.

## While an export runs

- PNG, PDF and the quality slider are disabled and a line says which file is being made. The switches stay live, as an export reads them when it starts, and so does File.
- Then the saved-file toast names the file, starting under this panel (Message card).
