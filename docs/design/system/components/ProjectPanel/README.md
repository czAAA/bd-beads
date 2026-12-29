# ProjectPanel: everything about the open Project (`src/components/project/ProjectPanel.vue`)

The body of the Project dropdown, in the MenuPanel card's shell and shared parts. It holds nothing the Selection bar, the Progress bar, the Tool pill or a Frame's sheet already does. Hidden, not disabled, while no Project is open.

## Head (always shown)

1. **Title line:** `project` in the `label` style, and at the right the save state in words with its icon, wrapping rather than pushing the icon out.
   - Saved: `check` and words in `accent-strong`.
   - Not saved: an accent dot and words in `muted`, which also say when the reference image could not be kept or the Project is open in another tab.
   - Failed: `danger`; a press on the icon tries again.
   - **Approved, not yet in the app (ticket 0323):** the cloud state, `cloud` in `accent-strong` when saved there and `cloud-off` in `faint` when not signed in. Its words wait in [`copy/panels.md`](../../copy/panels.md). Until cloud sync there is no cloud icon.
2. **Project file line:** the panel's one `primary` button, **Save Project file**, and, only where the browser can link a file, **Save Project file as…** (ADR 0090). At the right the file's own state, a check or a cross, with the rest in its Tooltip (SaveStates card). It is the action the save ring and Ctrl/Cmd+S run; only this panel words it Save, since its head is about saving.
3. **Name:** one line, the whole name in a Tooltip, with a pencil that edits it in place.
4. **Huge-Project warning,** only with a layer over 250,000 beads: one quiet row with an Info button that says how to move a part out through the Shelf.

The floppy (`save`) is never the state ([Icons](../../assets/Icons/README.md#notes-on-single-icons)).

## Sections

1. **add a frame:** Frame from starter (›, StarterGallery card), Fit a Frame to the drawing, Drag a Frame. Open with no Frame, folded once there is one. At the Frame limit all three are disabled and a line says why. A Frame never lands on another or in its margin.
2. **frames,** only with a Frame: open with one, folded from two, so the panel stays short. A still row for each, in the order made: picture, name, its Technique and size, or a Custom frame's shape and first setting. The row does not press. At its end, always shown, are **Show this Frame** (the panel stays), **Export this Frame…** and **Remove Frame…** (`danger`; both close the panel first). The rest of a Frame is on its sheet (MarginSheet card).
3. **canvas:** the Canvas's Layer settings (LayerSettings card), Background included. They change at any time, with a Frame and once Row progress has started. With a Frame the header says it sets what is outside the Frame.
4. **reference image:** the one picture to bead over (ReferenceImage card). Show and hide is the strip's button, not repeated here.
5. **The Project's own rows,** with no title and no fold:
   - **Colors used,** shown as "Beads needed": the colors of the Canvas and every Frame together, sketches and copies too, where a Frame's Beads needed counts that Frame's beads to buy. Folded, it shows the total; with no bead there is no row. Each layer is weighed at its own Bead; one color with no weight leaves the total without grams. Unfolded, it is the shared table with Replace color (BeadsTable and ReplaceColor cards).
   - **Export settings** unfolds Name on exports and the export's settings, and no export button: a Frame is exported from its row above. Folded each time the panel opens, kept nowhere.
   - **Clear all beads** (`danger`) empties every bead and turns Row progress off, after a question, in one Undo step. The Project stays.
   - **Delete Project** (`danger`) asks nothing: it goes to Recently deleted with an Undo toast, and the most recently updated other Project opens, or the empty Canvas.

## Behavior

- **Editing a line in place** (the name; the maker's name elsewhere): the pencil swaps the words for a TextField with Save and Cancel, and a counter near the limit. Enter or a press outside saves, and that press does nothing else; Escape or × cancels. Empty is refused. A name left as it was is kept whole, even one over the limit that came in with a file; changed and still too long, it is refused.
- A rename is saved at once and is not an Undo step.

## Sizes and input

The Frame rows' buttons are `touch-target` square on a coarse pointer.

## Accessibility

- The save state is a polite live region, so a failed save is announced.
- A pencil and a Frame's buttons are named for what they act on.
- Escape closes an open picker first, then ends an edit (focus back on its pencil), then closes the panel. Focus returns to the Project button, also after a question asked from a row.
