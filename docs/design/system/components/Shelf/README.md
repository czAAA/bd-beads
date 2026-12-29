# Shelf

The Projects library as two folding sections of paper tags, Projects and the Shelf of Motifs (spec 1284). Approved 2026-11-29, built by ticket 1286. Design session "Shelf of Motifs", option B1 "Framed picture" (ticket 1285), drawn on the iPad in landscape, English, dark.

## The library

**Approved 2026-12-06, not yet in the app (ticket 1312, ProjectsLibrary card):** the library becomes a page of its own; its layout, Project rows (paper tags the full width), Recently deleted, the Library size, the Activity map and multi-select are the ProjectsLibrary card's. A Project's Delete no longer asks and Recently deleted is in the app (ticket 1318); a Motif tag adds "{count} beads · added {date} · {size}". The tags keep this card's paper-tag look.

Inside the Projects library Subpanel (MenuPanel card), top to bottom: the three file rows and their rule as before, one search field, the Projects section, the Shelf section.

- **Search:** one TextField, placeholder "Search Projects and Motifs", filtering both lists by name. While it holds text, Technique sections with no match are hidden and reordering is disabled (a filtered list has no order to change). Nothing found: "Nothing named “{query}”" where the sections were.
- **Homepage:** its Projects library shows the same Shelf; no Motif is faded there, and a tag pressed opens the editor on the Projects library.
- **Sections:** PanelSections "Projects" and "Shelf". Folded, each shows its count. The Shelf holds one PanelSection per Technique, indented, its summary "{count} / 10"; the open layer's Technique is first and open, the others folded.
- **Empty Shelf:** "No Motifs yet" over "Select beads on the Canvas, then tap Add to Shelf.", in the look of "No Projects yet".
- **Full Technique section:** a note under its header, "{technique} is full: 10 of 10 Motifs. Delete one to add another."

## The paper tag

Both lists are paper tags: `elevated` fill, a 1px `line-strong` edge, `radius-lg` corners except the top-right one, cut at 45° by `--paper-tag-cut`, with a `--paper-tag-hole` hole (a `line-strong` ring, the panel showing through) centred `--paper-tag-hole-inset` in from the top and right. Flat, no shadow. The whole tag is one button under its own controls: it opens the Project or pastes the Motif.

A Project tag is the bigger of the two and carries a picture well and a kind label, so the two are told apart without a color.

## Project tag

At least `--project-tag-min-height`, padding 4 8, gap 12.

- **Picture:** a well, `--project-tag-picture-width` × `--project-tag-picture-height`, `board`, `radius-sm`, the Project's thumbnail centred in it: its Last edited Frame, or every Piece on the Canvas while it has no Frame.
- **Facts:** the label "project" (`meta-tiny`, `muted`); "project · open" on the open one. The name (`title`), one line, ellipsis, with a pencil right after it that stays shown however long the name is. "{technique} · {bead}" of the Canvas's layer, then the Frame's size, the last save and the maker's name ("24 × 14 beads · saved Nov 12 · Ada"; no size without a Frame), both `meta-small` in `muted`. The last line keeps its Pieces Tooltip.
- **Delete:** the `delete` icon in `danger`, bottom-right, always shown. It asks "Delete “{name}”?" as before (ConfirmDialogs card; control `delete-project`).
- **Rename:** the pencil (control `rename-project`) turns the name into a TextField in the tag, at most 40 characters, saved and cancelled as the Project panel's name is.
- **Open:** a 2px `accent` edge; its name and label `accent-strong`.
- **Sealed** (MenuPanel card): the well holds the `library` icon in `muted`, no Technique line, the bead count and last save, no pencil.
- Newest first; no reordering.

## Motif tag

At least `--motif-tag-min-height`, padding 2 0. Left to right:

- **Reorder column,** `touch-target` wide: Move up (`arrow-up`), the drag handle (the AreaMoveGrip's 18 × 4 pill, `muted`), Move down (`arrow-down`), each `--motif-tag-move-height` tall. Move up is disabled on a section's first tag and Move down on its last; all three while searching. The two arrows are the keyboard way.
- **Picture:** `--motif-tag-picture` square, no well, the Motif's beads in their Technique's layout.
- **Facts:** the name (`control`), one line, ellipsis, its pencil right after it. "{technique} · {bead}" (Brand and shape), then "{width} × {height} beads · saved {date}", the day it was added; renaming doesn't change it.
- **Delete:** the `delete` icon in `danger`, bottom-right. At once, to Recently deleted, with an Undo toast "“{name}” moved to Recently deleted." for 5 s.
- **Rename:** the name becomes a TextField in the tag. The name is trimmed, at most 40 characters, and stored so; left empty, the old one stays.
- **Dragged:** the tag lifts out of the list with an `accent` edge and follows the pointer; the others make room.
- **Hit areas:** the tag's small controls are under `touch-target` in height (three stacked in a tag this short), a deliberate difference signed off with the design; each takes the whole width of its column.

## Add to Shelf and Paste

- **Add to Shelf:** a Selection bar button after Cut and Paste, icon `add-to-shelf` (ticket 1294), Tooltip "Add to Shelf" with ⇧A (control `add-to-shelf`; ContextBar card). Disabled with its reason: the section full ("{technique} is full: 10 of 10 Motifs. Delete one from the Shelf first."), over 40,000 beads ("Add to Shelf takes up to 40,000 beads."), no drawn bead ("Select drawn beads to add them to the Shelf."). Done: the toast "{name} is on the Shelf.", the Selection kept.
- **A tag pressed:** the panel closes and Paste mode starts as after Copy (ContextBar card); on touch its toast reads "Tap the Canvas to place “{name}”. Pick a tool to stop."
- **Any layer takes a Motif (ticket 1293):** a stamp lands on any Technique's layer as Paste does, row by row and column by column. No tag is ever disabled.
- **Opened from the Canvas (ticket 1293):** the strip's Shelf button and the Radial toolbox's Shelf open the library with this section unfolded and scrolled into sight.
- **Another Color catalog:** an info toast "Colors changed to the closest {catalog} ones: {from → to, …}."

## Import

A Project file with a Shelf, opened while this Shelf holds Motifs, asks in a Modal (ConfirmDialogs card): "This file has a Shelf too", "The file’s Shelf has Motifs: {file}. Yours has: {mine}. Take imported replaces yours.", buttons Keep mine (focus first, also Escape), Take imported, Merge (primary). After a Merge that left Motifs out: "Shelves merged. Didn’t fit: {names}."; otherwise "Shelves merged.".
