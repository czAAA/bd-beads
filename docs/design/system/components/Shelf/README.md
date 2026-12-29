# Shelf: Projects and Motifs as paper tags, and the ten Motifs a Technique keeps (`src/components/project/PaperTag.vue`, `ProjectTag.vue`, `MotifTag.vue`, `ShelfList.vue`)

The page around them is the ProjectsLibrary card's.

## Look

- **Paper tag:** `elevated`, a 1px `line-strong` edge, `radius-lg` but for the top-right corner, cut by `--paper-tag-cut`, with a hole (`--paper-tag-hole`, `--paper-tag-hole-inset`) that shows what is behind. Flat, no shadow. The whole tag is one button under its own controls: it opens the Project or pastes the Motif.
- **Project tag** (in the Subpanel; the page's rows are the ProjectsLibrary card's): the bigger of the two, at least `--project-tag-min-height`, with a picture well on `board` (`--project-tag-picture-width`, `--project-tag-picture-height`) and a kind label, so the two are told apart without a color. The picture is its Last edited Frame, or every Piece while it has none. Then the name with its pencil, always shown, Technique and Bead, and size, last save and maker; at the right Export Project file and Delete.
- **Motif tag:** at least `--motif-tag-min-height`: the reorder column, the picture with no well (`--motif-tag-picture`), the name with its pencil, Technique and Bead, size and the day it was added, which renaming doesn't change. On the page it adds beads and stored size.
- **Motif actions:** Make Project; Copy Motif, the same as pressing the tag; Add Motif as Frame, only while a Project is open; Export Motif file; Delete (`danger`).

## States

- **Open Project:** a 2px `accent` edge, name and kind in `accent-strong`.
- **Sealed:** the well holds the `library` icon, with no Technique line and no pencil.
- **Dragged:** the tag lifts out with an `accent` edge and follows the pointer; the others make room. Escape drops it back.
- **Empty Shelf:** a title and how to add a Motif, in the look of an empty Projects list.
- **Full section:** a note under its header says to delete one first.

## Behavior

- **Sections:** one for each Technique, its count of ten always shown. The open layer's comes first and open, the others folded, afresh each time.
- **Order** is by hand in a section: no sort, no filter. Projects are newest first with no reordering. While a search filters the list, reordering is off, since a filtered list has no order to change.
- **Rename** happens in the tag; a Motif's name left empty keeps the old one.
- **Delete** asks nothing: it goes to Recently deleted with an Undo toast.
- **Add to Shelf** takes a Selection or a Frame with drawn beads, up to 40,000 beads, and keeps the Selection. The Selection bar's button (⇧A) is disabled with its reason when the Technique's section is full, the Selection is too big or it holds no drawn bead; a Frame's says it in a toast.
- **Pressing a Motif** closes the library and starts Paste mode. Any layer takes it, whatever its Technique, so no tag is ever disabled. On a layer with another color catalog its colors become the closest ones and a toast names them.
- **Add Motif as Frame** is disabled, with its reason, at the Frame limit.
- **Import:** a Motif file merges without asking, and a lone Motif then asks where it goes. A file with a Shelf asks only when this Shelf holds Motifs (ConfirmDialogs card). Motifs that did not fit are named in the toast.

## Sizes and input

The reorder column is `touch-target` wide, but its three controls are only `--motif-tag-move-height` tall, a deliberate exception: three stack in a tag this short, and each takes the column's whole width.

## Accessibility

- Move up and Move down are the keyboard's way to reorder; the handle takes ↑ and ↓ too. Each is named for its Motif and says why when it is disabled.
- A tag's focus ring is drawn inside its edge, as the cut would clip it.
