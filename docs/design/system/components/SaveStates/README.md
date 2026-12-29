# SaveStates: saved, not saved and save failed (`src/components/project/ProjectHead.vue`, `src/components/shell/AppShell.vue`)

## In this browser

On the Project panel's title line, in words beside a mark:

- **Saved:** a check.
- **Not saved yet:** a change not yet written, a Reference image that couldn't be kept, or a Project open in another tab, each in its own words.
- **Not saved:** the write was refused. The line says why and its warning button tries again. The notice row above the canvas box says it too, for the whole library, with **Save Project file** as the way out (Message card). Both stay until a save succeeds, and closing or reloading the tab asks first, as the latest change is only on screen.

## As a file

Beside the Save Project file button (ProjectPanel card): a check once a saved file holds every bead, a cross once something was drawn since. It is a status, never a button, and its Tooltip has the rest.

- What is saved shows a check, never the floppy disk ([Icons](../../assets/Icons/README.md#notes-on-single-icons)).
- A saved file is named in a toast (Message card).

## Accessibility

The title line is a polite live region.
