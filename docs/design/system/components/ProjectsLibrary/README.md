# ProjectsLibrary: every Project and Motif on this device, as a page (`src/components/project/LibraryPage.vue`; as a Subpanel, `ProjectsLibrary.vue`)

An App page in the canvas box, under the Canvas strip, in place of the editor (ADR 0085). The Menu's row opens it; the strip's and the Radial toolbox's Shelf open it on the Shelf. Leaving the editor goes through its leave guard. Paper tags and Motifs are the Shelf card's.

## Look

- **Rail** (`--library-rail-width`, `panel`, a 1px `line` edge): the title, then rows with their counts (`--library-list-height`): Projects, Shelf, and Recently deleted only while it holds something. The current one is `elevated` with an `accent` edge (`--library-list-edge`) and `accent-strong` words.
- **Rail's foot,** library-wide, in this order: the maker's name, Import file, Export library, the size with the storage state, Delete all Projects (`danger` text). The size stands between Export and Delete all, so no danger button sits next to the one that saves.
- **Main column:** one search field for Projects and Motifs, then the current list.
- **New Project row:** first in the list, dashed 2px `line-strong`, `--library-new-height`, an `accent` dot (`--library-dot-size`). Hover darkens the dash; no lift. Hidden while searching. The Menu's New Project runs the same action.
- **A Project row:** a paper tag as wide as the column, at least `--library-row-min-height`. The picture in its well (`--library-row-picture-width`, `--library-row-picture-height`); the kind, the name (`title`) with its pencil, linked-file and huge-layer marks, Technique and Bead; then size in beads, last edit and stored size (`meta-small`, `muted`); with a Tooltip that adds its dates, Pieces, Frames and maker; then the actions, always shown so that touch reaches them: Export Project file, Duplicate, Delete, and a ⋯ menu holding the same.
- No Row progress anywhere in the library.
- **Empty library:** three cards in place of the rows: New Project, Import file, Convert image, each its existing action.

## States

- **Open and hover use two channels.** The open Project says so in its kind (`accent-strong`), with a 2px `accent` edge and a tint (`--library-row-tint`), always. Hover lifts the row (`--library-row-lift`) with `elevation-float-filter`, which follows the cut corner, and never changes a color. The open Project is not pinned: the sort wins.
- **In another tab,** in `muted`: told for the open Project only, since a Project not open here can't know.
- **Sealed** (over the size gate, or the one that did not open last time): never decoded, so no picture, Technique, pencil or Duplicate, and it shows under the All filter only.
- **Huge layer** (over 250,000 beads, the Fill cap): a `warning` mark whose Tooltip says how to move a part out: a Selection, Add to Shelf, then Make Project. Quiet, not a nag.

## Behavior

### Projects

- **Sort:** Last edited (the last save), Created, Name (by the app's language, numbers by value), Size. An arrow button turns it around, named by the order as it is now. Both are kept on the device; another sort starts forward.
- **Filter:** one chip for each Technique in the library. Projects only.
- **The Shelf goes on below** the last Project while it holds a Motif (in a search, one it finds), but not in select mode.
- **Duplicate** takes the next free name and the reference image, and opens nothing: its toast offers Open.
- **Maker's name:** saving it adds it to every Project that has none, without changing their order or dates, but not to one open in another tab or in Recently deleted. Clearing it changes no Project. New Projects start with it (NameOnExports card).

### Select mode

Its button enters it, with no Shift or Ctrl, so touch has it too. A press on a row then ticks it, and the row's pencil and actions go away. The Shelf and Recently deleted take no part. A bar sticks to the column's foot (`accent-2-soft`, `accent-2`, `elevation-3`): the count and size of the ticked rows that show, **Export as file** (exactly those Projects, no Shelf, never a linked file), **Delete** (one toast, one Undo for all) and **Done**. Escape leaves it before it leaves the page; so do another list and a delete.

### Recently deleted

- Holds Projects and Motifs for 7 days, a fixed time with no setting, then deletes them for good. It counts toward the library's size, is on this device only and never goes into a library file.
- Deleting one asks nothing, as Undo and this list bring it back. Delete all Projects asks, then moves them here.
- Newest first, each with the days it has left; the search filters it by name. **Restore** gives a taken name the next free number, and puts a Motif at the end of its Technique's section; a full section says so and the Motif stays here. **Delete now** and **Empty** are for good and ask nothing. The last one gone returns to the Projects.

### Activity map

Above the Projects while there is one, on `board`. A log, never a streak: no streak count, no reminder, nothing that asks to come back.

- **Folded** (the default, kept on the device): one row of beads, a week each, and the last year's count, whatever year the open map shows. **Open:** a bead for every day, weekdays and months named, a chip for each year with data, and a legend.
- A day is a bead, not a square (`--activity-bead-radius`), empty where nothing changed, so the grid always shows. Busier days take `--activity-bead-1` to `--activity-bead-4`, never the yellow accent: a day's share of the busiest day shown, a week's of the busiest week.
- "Last year" never starts before the device first ran the app, or the log's first day if that is earlier: a new maker's map fills from the left rather than showing months of nothing.
- **Pressing a day** lists only the Projects changed that day, with that day's count in place of the last edit; the chip's × or a second press clears it. A day whose Projects are all gone lists nothing until it is cleared.
- A day counts beads as the save ring does (SaveReminder card), so Undo takes them off. A deleted Project keeps its past days but is not named. The log travels inside a library file, only its own Projects' part in a file of some, and is merged on import (ADR 0107).

### Size, storage and the nudge

- **The library's size** is what is stored on the device: Projects, Shelf and Recently deleted. The browser's own estimate is never shown.
- **The storage state** says whether the browser keeps the library, and nothing where it can't tell. Where it may be cleared, an Info button says why and what to do.
- **The nudge** is a `warning` notice on top, only under pressure: over 80% of the quota, or a failed save. It offers to empty Recently deleted first, because room comes back only then. Next come the two biggest Projects and the one longest untouched, never the open one, each with export and delete in one press. A cancelled save deletes nothing. It goes once there is room.

### Import

- **One Import file** wherever it stands, and one handler that reads the kind: a Project, library or Motif file. Several files at once are one import, with one question about clashes and one about the Shelf (ConfirmDialogs card). One toast says where things landed, with Open when one Project came in. A Project whose name is only spaces takes the next unnamed one, so no row is blank.
- **The file picker** offers only Project files where the device has no touch, and every file on a touch one, which would grey them out (ADR 0048).
- **Drop anywhere:** while a Project file is dragged over the app, a scrim with a dashed `accent` frame and one card say so; it fades, and nothing else moves. A picture goes to Convert image. A drop a control has taken, or any while a dialog shows, is left alone.

## As a Subpanel

The Homepage and the demos show the library inside the Menu: the file rows, a rule, one search, then two folding sections, Projects and Shelf, of paper tags. No rail, map, select mode or Recently deleted; what is deleted there goes to the same list. Delete all Projects is in the editor's demo alone. A Motif pressed on the Homepage opens the editor on the library. While the library loads or can't be read, its place says so (Loading and Message cards).

## Sizes and input

Under 48rem the rail stacks on top, the page scrolls as one, a row's facts stack and its picture is smaller (`--library-row-picture-narrow-width`, `--library-row-picture-narrow-height`).

## Accessibility

- The page is a region. Focus lands on the current rail row; Escape goes back to the editor.
- A day's bead is named with its count, its date and its Projects. A sort arrow is named by the order, a row's action by its Project.
