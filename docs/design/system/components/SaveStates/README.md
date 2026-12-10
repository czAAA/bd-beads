# SaveStates

Save failed, not saved and Saved.

- Save failed: the library-wide notice row under the header (Message, `danger` edge), the app's sentence and Export Pattern as the way out; the save box's label turns to the `danger` warning "not saved · this device".
- It stays until a save succeeds. While it stays, a reload or closing the tab asks first with the browser's own "Leave site?" question, since the latest change is only on screen (ticket 0858). Import and conversion errors stay beside the control that caused them (see Import results, New Pattern form).
- Saved: the Project panel's title line says it in words beside a check, "Saved in this browser"; a change not yet written reads "Not saved yet" (ProjectPanel card, ticket 0858). The strip's Project button shows the open Project's name from 1024px up, so which Project the state is about is on screen; under that, where the strip may show none, the open from the library says the name in a toast, and the Frame and Export panels' title lines and the tab's title carry it (CanvasStrip card, ticket 0986). Saving a Project file names its file in the one saved-file toast, "Saved to Downloads: {file}", "Saved where you chose: {file}" or "Saved into your file: {file}" by its route (Message card, tickets 0859, 1139).
- The Project file's state: on the Project file line under the title line (ticket 1343: the Export Project file button at its start), "Saved on this device" in the same style, with a check when a Project file of the open Project holds every bead (one was saved and nothing was drawn since) and a cross otherwise, muted like "Not saved yet". A status, never a button: the cross dismisses nothing. Its Tooltip says the rest: the save ring's body, then the beads since the last file and when that file was saved, or "No Project file yet" (ticket 1192).
- One icon, one meaning (ticket 0858): the floppy disk (`save`) is only ever the action of saving a Project file (the Export Project file row, the save ring). The saved state is a check (`check`), never the floppy.

Hand-written from the Phase A sign-off (forms, screens and states); static rendition.
