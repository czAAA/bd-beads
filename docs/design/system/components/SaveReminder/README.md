# SaveReminder: the save ring, a round button that offers a Project file once much has been drawn since the last (`src/components/canvas/SaveReminder.vue`, `src/composables/project/useSaveReminder.ts`)

The browser keeps the work but can clear it; a Project file stays. The ring says so quietly, and is there only while the file is behind. It never warns or blocks, and its words never say "lost" or "deleted".

## Look

- **Ring:** under the Canvas strip at the drawing area's top right (`--save-ring-inset-top`, `--save-ring-inset-right`), its right edge on Export's, as tall as the strip's buttons (`--strip-item-height`). The Tool pill's material, since it floats over the drawing: `elevated`, 1px `line`, `radius-full`, `elevation-2`. The `save` icon in `accent-strong`, alone. It stays still while the canvas pans, zooms or turns.
- **On an iPad's expanded Frame** (approved 2027-01-02 (ticket 1561), not yet in the app: ticket 1562) there is no ring and no label. A dot on **···** and its Save row stand for them from the threshold until a save, with no wait to dock. The count is the button's description, said once as the dot comes.
- **Label:** a pill of the same material hanging under the ring, over the drawing, so it covers no strip control: the action (`tab`, `ink`) and the count in words (`meta-small`, `muted`). A bare "+89" would read as beads not saved.
- **High contrast:** `ink` icon, 2px `line-strong` edges.
- **Stacking:** `z-chrome`: over the beads, Frame, margin sheet and rulers, under the Selection bar, panels, toasts and dialogs.

## States

- **Hidden** below the threshold, with no Project open, on the Homepage and in Convert image.
- **Shown** from the threshold: 150 beads, or 300 where the browser has granted persistent storage, since storage pressure can't clear the library then.
- **Label open:** as the ring appears, at every further 100 beads, and once when a Project opens at the threshold or over it with its last file, or its creation, 7 or more days ago.
- **Docked:** after a minute and a half on the canvas the ring leaves it, and a dot sits on the strip's Project button until a save, hidden while the Project panel is open. That panel then says the file's state. There is nothing to dismiss.

## Behavior

- **What counts:** each bead painted, erased, filled, pasted or cleared since the last Project file, so one painted and then erased is 2. Undo takes off what it undoes, never below 0. Moving or turning a Frame, or a change of Technique or Bead, counts nothing. It is kept on the device beside the Project and never written into its file.
- **What resets it:** any Project file of this Project, by any route, Export library included. A PNG or a PDF does not. An imported Project starts at 0, as it came from a file.
- **Never mid-stroke:** the ring and its label wait until nothing has landed for 3 s and no panel, dialog or Adjust is open. A Project opened over the threshold shows its ring at once.
- **The label** stays for `--save-ring-label-time`, or while hovered or focused and 1 s after. There is no "Later" and no ×: closing back to the ring is the "later". It is part of the button. Before a first file the reason to save takes the count's place, as "since the last file" would mean nothing.
- **Press:** runs Save, the one Project file action of the Project panel and Ctrl/Cmd+S. The ring has no save path of its own and never runs Save as.
  - Where the browser can link a file (ADR 0090) the first Save asks where, and later ones write into that file. A permission dropped is asked again; refused, or with the file gone, Save asks where again, with no error.
  - Elsewhere every Save is a download or a share sheet, and Save as is hidden.
  - A dialog that won't open, or a write that fails, becomes a download, with no error.
  - The saved-file toast names the file (Message card). A cancelled dialog changes nothing; a refused download keeps the count.
- **Motion:** the ring scales and fades in over `duration-slow`, the label settles from a little higher; under reduced motion both only fade.

## Sizes and input

- The label is never cut: it takes at most the room to the screen's left edge, and where the count doesn't fit only the action shows.

## Accessibility

- A Tab stop of its own, after the strip and before the drawing. It is named by the action, with the count as its description, so no plural stands inside a sentence. Its Tooltip gives the key, the reason, the count and the last file's age.
- A polite live region says the count once each time the label opens.
- Ctrl/Cmd+S and Ctrl/Cmd+Shift+S work with a Project open whether or not the ring shows, from a text field and under a panel too, and never fall through to the browser's Save page; with no Project they do nothing. Where Save as is hidden its keys run Save.
