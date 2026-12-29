# ConfirmDialogs: the questions asked before something is lost, or where one press can't know the answer (`src/components/ui/ConfirmModal.vue`, `ChoiceButton.vue`, `src/components/shell/AppDialogs.vue`)

The shell is the Modal card's, how a question is worded is `writing.md`'s.

## Look

- Two buttons: the way out at the left (`in-box`), the answer at the right. A destructive answer is `danger`-filled, a harmless one `primary`.
- **Several answers, one split button:** its left part names the answer picked and runs it; past a hairline in the label's color an arrow opens a Menu of them all, the picked one checked. A long answer wraps inside the button.

## Behavior

- **The way out has focus first,** and Escape is the same as pressing it. It reads Cancel, except where it says what it keeps (Back to converter, Keep writing, Keep mine) or where it leads.
- A press on the scrim does nothing: a question wants an answer (ADR 0061).
- **Picking an answer only puts it on the button;** the next press runs it. The button is `danger` while it holds a destructive answer.
- An answer that can't be picked stays listed, disabled, with an Info button that says why and how to enable it.

## What asks, and what doesn't

**Nothing asks** where Undo or Recently deleted brings it back: deleting one Project or Motif, Rotate Frame, or opening a Project while everything is saved.

| Question | Its rule |
|---|---|
| **Remove Frame?** | Always asked. Merge into Canvas, Remove Frame, or Remove and copy. It starts on Merge only where the picture stays as it was: the Frame has the Canvas's Bead and exact angle. Merge can be picked only with no Frame shape, the Canvas's Technique and settings, and the same turn; it puts the beads the Frame shows on the Canvas, in place of what it hid. Remove and copy starts Paste mode. The message names what is out of sight and the rows marked done. One Undo brings all of it back. |
| **Change to {Technique}?** | Only once a row is marked done, as the change resets Row progress. It leaves out that Undo brings both back. |
| **Remove row?** or **column?** | Says what happens to the rows marked done. |
| **Reset progress?** | Says that Undo does not bring the marks back, as Reset is no Undo step. |
| **Clear all beads?** | Says beads, never cells, and that Undo brings them and the marks back. |
| **Replace bead?** | Asks no layer: the Bead was picked in one layer's settings. The message names that layer and both Beads' sizes, and a Frame's Estimated size before and after, always in mm so they compare. Its answer is `danger`. |
| **Remove color?** and **Remove all custom colors?** | Says how many beads go with the color. |
| **Remove image?** | The reference image leaves this Project. It is no Undo step. |
| **Delete all Projects?** | Its title counts them, sealed ones too. Delete, or export them all first; that deletes only once the file is handed over. Both go to Recently deleted. |
| **Delete your account?** | Says what goes and that Projects stay. No other answer: nothing on the device is touched. |
| **Leave the converter?** | Only once a picture is set. Not undoable, as nothing is in a Project yet. |
| **Discard this report?** | FeedbackSheet card. |
| **Open “{name}”?,** a huge Project | Harmless, with the bead count in millions: opening may be slow or fail. |
| **Open “{name}”?,** after an import | What came in is already in the library, so the question is only where to be. The name is in the title, as a long one doesn't fit a button. It says when a taken name was changed. |
| **Switch Project?** | Only while the last save failed. |
| **Already in your library** | Below. |
| **This file has a Shelf too** | Only when this Shelf holds Motifs. Three buttons: Keep mine, Take imported, Merge (`primary`). |
| **Where should this Motif go?** | For a file of one Motif with a Project open: place its beads, add it as a Frame, or open it as a Project. The first that can be picked is the default. Cancel leaves it on the Shelf. |
| **This Project is open in another tab** | Asked at once, before any edit, because this tab saves nothing meanwhile. Work here instead takes the Project over, and the other tab asks in its turn; the way out opens another Project. Until answered the tools are off and a press on the Canvas asks again. It never offers to close the tab: a page may close only a tab it opened. |

- **After a failed save,** opening an import and switching Project offer to save first (the default), which goes ahead only once the save gets through, or to go on without saving.
- **Already in your library** (ADR 0105): the two versions side by side, the newer one marked, with Replace, Keep current and Save as copy.
  - With one Project a press answers at once, and focus starts on the safe answer: Replace only where the file's is newer.
  - With several, each row holds its pick, a line on top sets them all, and Import answers.
  - Escape keeps what the library holds.

## Accessibility

A question is an `alertdialog` described by its message; Already in your library, which is compared before it is answered, is a `dialog`.
