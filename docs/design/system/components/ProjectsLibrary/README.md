# ProjectsLibrary

The Projects library as a page of its own, with Recently deleted, the library's size, the Activity map, multi-select, the storage nudge, dropping a file anywhere and the huge-Project warning. Approved 2026-12-06; **in the app so far (ticket 1314): the page, its rail (Projects, Shelf, Import file, Export library, Delete all Projects), the dashed New Project row, the empty library's three cards and the Shelf list; (ticket 1315) the Project rows with their facts, Linked-file badge, details Tooltip and actions incl. Duplicate, "in editor" and "in another tab", Sort and the Technique chips; (ticket 1318) Recently deleted; (ticket 1317) the huge-Project warning, on the row and in the Project panel; (ticket 1319) the sizes, the Library size, the storage state and the nudge; (ticket 1320) Select mode; (ticket 1321) the Activity map and its log in the library file**: design ticket 1312 lists the tickets that build it. Design session "Projects library redesign" (option 1C "Library page", 2A "Veil", 3), drawn at desktop 1710×907 at 2×, English, dark. Until those tickets land, the MenuPanel card's Projects library Subpanel and the Shelf card are what the app draws; once they land, this card wins where they differ. The paper tags themselves stay the Shelf card's.

## Where it lives

- **An App page** (ADR 0085) in the canvas box, under the Canvas strip, in place of the editor, as Convert image is. The Menu's **Projects library** row opens it (control `saved-projects`, no Subpanel any more), and so do the strip's Shelf button and the Radial toolbox's Shelf, on the Shelf list. Leaving the editor goes through its leave guard. Back returns to the editor on the open Project.
- **New Project** stays a Menu row (`accent`, `plus`), and is also the first row of the Projects list (below). Both run the same action (control `new-project`), with no code path of their own.

## Layout

- **Rail:** `--library-rail-width` wide, `panel` fill, a 1px `line` edge on its right, padding 20 16 16, gap 12.
  - The title "Projects library" (`title`).
  - Three rows, `--library-list-height`, `control`, each with its count at the right in `muted`: **Projects** (`library`), **Shelf** (`shelf`), **Recently deleted** (`delete`, only when it holds something). The current one has `elevated` fill, a `--library-list-edge` `accent` edge on its left, its label and count in `accent-strong`. Hover is `hover-fill`.
  - At the rail's foot, first, the **maker's name** of this device (ticket 1383): the label "Maker's name" (`label`, `muted`) with an Info button ("Goes on new Projects' exports. Saving it also adds it to Projects that have none."), under it a pencil line (EditableLine; empty reads "Your name"). Saving writes it into every Project with no name of its own, without changing their order or dates (not one open in another tab, nor one in Recently deleted), and a success toast says how many; clearing it changes no Project. New Projects start with it (NameOnExports card). Below 48rem the line takes the foot's full width. The Menu's subpanel doesn't have it.
  - Then, library-wide: **Import file** (`import`), **Export library** (`export`, carries the Shelf; control `export-all`), the **Library size** ("48.2 MB", `meta`) with the storage state (below), and last, always shown, **Delete all Projects** (a text Button in `danger`, control `delete-all-projects`; ticket 1349). The size sits between Export and Delete all, so no danger button sits next to Save.
- **Main column:** the rest of the page, scrolling, padding 20 24. On top one search field, "Search Projects and Motifs" (Shelf card's rules), then the current list.

## Library size and storage state

- **Library size:** bytes as stored on the device, Projects + Shelf + Recently deleted, base 1000, one decimal ("0 B", "940 B", "3.1 KB", "48.2 MB", "1.4 GB"), a no-break space before the unit. `storage.estimate()` is never shown.
- **Storage state** beside it: "Kept by this browser" (`device`, `muted`) when storage is persisted; otherwise "Stored only in browser" with an Info button whose Tooltip reads "Safari clears data from sites you haven't used in a while. Export library to keep a copy."

## Activity map

At the top of the Projects list, above its header, the full width of the main column, on a `board` panel (`radius-md`, padding 8 10).

- **Folded** (the default, remembered on the device): the heading "{count} beads changed in the last year" (`control`) with **Show days** (`chevron-down`) at the right, and under it one row of 53 or 54 beads, a week each, the full width.
- **Open:** **Hide days** (`chevron-up`); the year chips (FilterChip card: "Last year", then each year with data) and an Info button whose Tooltip reads "Counts the beads painted, filled, erased or pasted each day, in every Project. Kept in this browser and in library files."; then 53 or 54 week columns × 7 day rows, a bead for every day of the range (365 or 366; a day after today an empty bead, not pressable), every weekday labelled (Mon to Sun, `meta-tiny`, `muted`), the months over the columns; the legend "Less ● ● ● ● ● More" under it at the right.
- **A day is a bead**, not a square: drawn as the `bead` icon draws one, a body with 38% corners, 1px inside a `bead-seam` cell, its hole in the middle in `bead-seam`, lit from the top left and darker toward its edge. A day with nothing is an empty bead (`bead-empty`), so the grid always shows. Busier days take `--activity-bead-1` to `--activity-bead-4` (the second accent mixed into the empty bead; never the yellow accent). The beads fill the width (about 25px at 1710 wide).
- **Tooltip** on a bead: "{count} beads on {weekday} {date} · {Project}, {Project}"; "No beads on {weekday} {date}".
- **Pressing a day** picks it: a `focus-ring` outline on the bead, a chip "{date} ×" in the Projects header (FilterChip card), and the list shows only the Projects changed that day, each with "{count} beads that day" in place of "edited …". The × or a second press clears it. Sort still applies.
- **Built as** (ticket 1321): the map shows above the Projects list only while the library holds a Project; the folded heading always counts "Last year", whatever year the open map shows; (ticket 1327) "Last year" never reaches back before the maker began, the day the device first ran the app (`openbeads:activity-since`, written once) or the log's earliest day if earlier: until a year has passed it is the 12 months from that month's 1st, filling from the left, then the 365/366 days ending today; a picked year is 1 January to 31 December; a month is named over the column holding its 1st; a day's level is its share of the busiest day shown (1 to 4, a quarter each), a week bead's the share of the busiest week; the day chip's accessible name reads "Show every day, not {date}" and a picked day with no Project left in the library lists nothing until cleared; a Project deleted keeps its past days in the log but is left out of the Tooltip's names. Open or folded is a device preference (`openbeads:activity-open`).
- **Empty** (no history yet): every bead empty, the heading "No beads changed yet. Each day you draw shows here."
- **What a day counts:** bead positions painted, filled, erased or pasted that day across every Project (the Save reminder's counting: Undo takes them off). The per-day log travels inside a library file (ADR 0107: the library file's optional `activity` field, merged on import by the larger count per day and Project; a file of some Projects carries only theirs). A log, never a streak: no streak count, no reminder, nothing that asks to come back.

## Projects list

- **Header:** "Projects" (`title`) and its count, then the Technique filter chips (FilterChip card; All · each Technique in the library; Projects only), and at the right **Sort** ("Last edited" with `chevron-down`; menu: Last edited, Created, Name, Size; remembered on the device), the **order arrow** and **Select** (`check`; in select mode the same button reads **Done**). No New Project button here.
- **Order arrow** (ticket 1349): a plain Icon button, `arrow-down` forward, `arrow-up` turned around, named by the order as it is now ("Newest first" / "Oldest first" for Last edited and Created, "A to Z" / "Z to A" for Name, "Biggest first" / "Smallest first" for Size), Tooltip body "Turns the order around." Remembered on the device; picking another sort starts forward.
- **The Shelf goes on below** (ticket 1349): under the last Project the same scroll shows the Shelf with its header and Export Shelf, while it holds a Motif (a search: one it finds), not in select mode. The rail's Shelf still opens it alone.
- **First row: New Project.** A dashed 2px `line-strong` row, `radius-lg`, 56px tall, a 32px `accent` dot with `plus`, "New Project" (`control`). Hover darkens the dash to `muted`; no lift.
- **A Project row** is a paper tag (Shelf card), the full width, at least `--library-row-min-height`, padding 6 (20 + `--paper-tag-cut`) 6 8, its columns: the picture well (`--library-row-picture-width` × `--library-row-picture-height`, `board`, `radius-sm`); the kind label, name with its pencil, Linked-file badge (`link`, Tooltip "Linked file: {file}") and huge warning beside it, and "{technique} · {bead}" under it; "{width} × {height} beads"; "edited {time} ago"; the size ("1.2 MB", right-aligned); then the actions. All facts in `meta-small` / `muted` but the name (`title`).
- **Actions,** always shown (no hover needed, so touch reaches them): Export Project file (`save`, control `save-project-file`), Duplicate (`copy`; control `duplicate-project`, the domain's `duplicateProject`), Delete (`delete`, `danger`), and ⋯ holding the same three. A sealed Project has no pencil and no Duplicate.
- **Details Tooltip** on the facts: "Created {date} · Last edited {date} · {pieces} · {frames} · by {maker}". No Row progress anywhere in the library.
- **Open vs hover, two channels:** the open Project's kind label reads "project · in editor" (`accent-strong`), its edge is 2px `accent` and its fill `elevated` tinted `--library-row-tint` (9%) with `accent`, always shown. A Project drawn in another tab reads "project · in another tab" (`muted`). Hover lifts the row `--library-row-lift` (2px up; `duration-fast`, `ease-out`) with `elevation-float-filter`, which follows the cut corner, and never changes a colour. `focus-visible` keeps its ring. The open Project is not pinned: sort wins.
- **Sealed:** the well holds `library` in `muted`; the bead count stands for the size in beads.

## Huge-Project warning

A Project with a layer over 250,000 beads (the Fill cap). Quiet, not a nag.

- **Row:** a `warning` icon (`warning` colour) right after the name; its Tooltip reads "A layer has over 250,000 beads, so Fill and piece counts don't work there. Select a part of up to 40,000 beads, add it to the Shelf and use Make Project there to move it out."
- **Project panel:** under the save state, one quiet row: `warning` + "Over 250,000 beads in a layer" (`small`, `muted`) and an Info button with the same Tooltip.
- **Moving a part out:** Add to Shelf, then the Motif tag's Make Project (Shelf card). The Selection bar's own New Project from selection is gone (2026-12-10): the Shelf does the rest.

## Multi-select

- **Select** in the Projects header enters it (touch too; no Shift or Ctrl). Each row gets a 24px box at its left edge, `accent` with `check` when ticked; a press on a row ticks it instead of opening it. The Shelf (hidden meanwhile) and Recently deleted take no part.
- **Bar** pinned at the page's foot over the list (`accent-2-soft` fill, a 2px `accent-2` edge, `elevation-3`, `radius-md`): "{count} selected · {size}" in `accent-2`, **Export as file** (an `accent-2` Button, `export`: one library-format file of these Projects, no Shelf), **Delete** (`danger`: to Recently deleted), **Done**.

## Recently deleted

- Holds deleted Projects and Motifs for 7 days (fixed, no setting), then deletes them for good. It counts toward the Library size.
- **Header:** "Recently deleted" and its count, an Info button ("Deleted Projects and Motifs stay here for 7 days, then are deleted for good."), and **Empty** at the right.
- **Row:** a small picture, the name, "Project" or "Motif", "deleted {time} ago · {days} days left", the size; **Restore** (a text Button) and **Delete now** (`delete`, `danger`).
- **Deleting one** Project or Motif asks nothing: it goes to Recently deleted with the toast "“{name}” moved to Recently deleted." and **Undo**. Delete all Projects still asks (ConfirmDialogs card), then moves them here.
- **Restore** puts a Project back in the library (a taken name gets the next free number, as an import's does) and a Motif at the end of its Technique's section on the Shelf; a full section says so in a toast ("{technique} is full: 10 of 10 Motifs. “{name}” stays in Recently deleted.") and the Motif stays. **Delete now** and **Empty** delete for good and ask nothing. The last one gone returns the page to the Projects.

## Storage nudge

Only under pressure: usage over about 80% of the quota, or a save that failed. A Message (Message card, `warning` edge) at the top of the main column:

- "This browser is short of room for your Projects."
- Then, in order: "Empty Recently deleted · {size}" with **Empty**; then the biggest and oldest-untouched Projects, "{name} · {size} · edited {time} ago", each with **Save to file & delete** (the Project file saved, then the Project moved to Recently deleted).

## Empty library

In place of the rows, three cards side by side (`elevated`, `radius-lg`, 1px `line-strong`): **New Project** (`plus`; "Pick a Technique, a Bead and a size."), **Import file** (`import`; "A Project, library or Motif file (.openbeads)."), **Convert image** (`image`; "A picture into a bead pattern, in up to {max} colors."). Each runs its existing action. The Library size reads "0 B"; Recently deleted has no rail row.

## Shelf list

The Shelf card's sections and Motif tags, unchanged in order and actions (Make Project, Export Motif file, Delete, manual order; no sort, no filter). Each Motif tag adds "{count} beads · added {date} · {size}" as its last line.

## Import file and dropping a file

- **One action** (control `import-file`): the rail's Import file, the empty library's card and the empty Canvas's button all open the same picker, and one handler reads the file's kind (Project, library or Motif file). Several files picked or dropped together are one import (ticket 1474): one clash question, one Shelf question.
- **Drop anywhere:** a `.openbeads` file dropped anywhere in the app goes to the same handler. While a file is dragged over the app, the window dims under a scrim (`canvas` at 70%) with a 2px dashed `accent` frame 12px in from its edge, and one card in the middle (`elevated`, `elevation-3`, `radius-lg`): a 32px `import` icon, "Drop to import" (`title`), "Project, library or Motif file (.openbeads)" (`small`, `muted`). It fades in and out with `duration-fast`; nothing else moves.
- **Result:** one toast that says where things landed, e.g. "Imported “Owl choker” to Projects. 2 Motifs added to the Shelf." with **Open** when one Project came in (ImportResult card).

## Built in ticket 1318 (notes)

- Recently deleted is kept on the device in a database of its own (a Project in its stored form, a Motif as it was), never in a library file; every start drops what is past 7 days. The search field filters it by name. The rows are plain cards (`elevated`, `line-strong`, `radius-lg`) with the narrow picture well (`--library-row-picture-narrow-*`), the size in the Library size's way of writing (base 1000, one decimal, no-break space). A Project over the size gate shows no picture. The Homepage's own Projects library deletes the same way and has no Recently deleted list of its own.

## Built in ticket 1315 (notes)

- **Last edited** is the Project's last save (the order the library always had); **Created** the newest first; **Name** (A to Z) by the app language, numbers by value; **Size** the biggest stored size first (ticket 1319). A sealed Project is never decoded, so it has no Technique: the Technique chips filter by the decoded Projects' Canvas Technique and a sealed one shows under All only.
- **Duplicate** adds the copy under the next free name ("Moth" gives "Moth 2"), with its reference image's picture, opens nothing, and says so in a toast with **Open**.
- "in another tab" is told for the open Project only, when another tab is drawing it (the tab-lock the editor already holds); a Project that is not open here cannot say whether another tab has it open.
- The details Tooltip's "by {maker}" is left out when no maker is set.

## Built in ticket 1319 (notes)

- A size is the stored JSON's length: a Project's as the library saves it (a sealed one's as it was read), a Motif's own, a deleted one's as Recently deleted holds it. The Library size is their sum. The row's size column is `--library-row-bytes-width` wide, right-aligned (left under 768px, where the facts stack). The Library size is read out as "Library size: 48.2 MB"; the Motif tag's new line is its last, under "saved {date}".
- Storage state: `navigator.storage.persisted()` read when the page opens and again when the library's size changes; a browser that can't say reads as not kept. Pressure (`navigator.storage.estimate()`, usage over 80% of the quota, or a failed save) is re-read the same way, so the nudge goes once the library is under the line or a later save works. The estimate is never shown.
- The nudge's Project offers are the two biggest Projects and then the oldest untouched, never the open one. **Save to file & delete** hands the Project file over and only then moves it to Recently deleted (a cancelled save deletes nothing); the room is only given back once Recently deleted is emptied, which is why that offer comes first.

## Built in ticket 1320 (notes)

- Select (control `select-projects`, `check`) sits after Sort in the Projects header and is left out of an empty library. In select mode a row shows a 24px box at its left edge (a 1px `line-strong` box; `accent` with `check` once ticked) and its edge turns 2px `accent` as the open Project's does; its name is plain text and its actions are away, so a press only ticks. No new token: the box is `--space-24`.
- The bar is the last child of the Projects list, sticky at the foot of the main column. "{count} selected · {size}" counts the ticked Projects that are shown (a search or Technique filter hides the rest from the count and from both actions), with the size summed from the stored sizes. Export as file and Delete wait for a tick. Done and Escape leave (Escape leaves select mode before it leaves the page), as does choosing another list or deleting.
- Export as file hands over one library-format file of exactly the ticked Projects (a sealed one from its stored form), no Shelf; like Export library it is never linked and counts them from 0 again. Delete moves them all to Recently deleted with one toast, "{count} Projects moved to Recently deleted.", and one Undo that brings them all back.
