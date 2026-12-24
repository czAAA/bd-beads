# ImportResult

**Approved 2026-12-06, in the app since ticket 1313 (ProjectsLibrary card):** "Open Project file" becomes **Import file** everywhere, and its result is one toast that says where things landed ("Imported “{name}” to Projects. {count} Motifs added to the Shelf.", with **Open** when one Project came in), whether the file was picked or dropped anywhere in the app. Errors are the same words, in a `danger` toast. The result line and the lines below no longer show; the words of the errors stay.

The result or error of Import file (ticket 0859, 1313).

- Results and errors show under the control that caused them, on a line of their own that wraps, as DESIGN.md says: no shadow, no close; they go when the next action happens.
- In the Menu panel the line shows under the Import file row, its text from the rows' label column, and the panel stays open after an import (ticket 523); there is no import toast. Under the empty Canvas's buttons it takes a row of its own.
- **Result:** "Projects added: {count}".
- **Errors** (`danger`, the `warning` icon), each saying what the file is and what to do (ticket 0859):
  - a picture (its type is `image/…` or its name ends in a picture's ending): "This is a picture. Use Convert image to turn it into beads."
  - a file named `….openbeads` that doesn't read: "This Project file is damaged and can't be opened."
  - anything else: "This isn't a Project file. Choose a file ending in .openbeads."
- **Several files at once** (ticket 1474): the ones that came in share one result toast, Motif files saying theirs in their own; the ones that didn't are named in one `danger` toast, "Couldn’t import: {names}. Import each file on its own to see why."
  The other languages are in `copy/projects.md` (Project file copy).

Hand-written from the Phase A sign-off (forms, screens and states); static rendition.
