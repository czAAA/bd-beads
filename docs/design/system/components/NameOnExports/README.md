# NameOnExports: where the maker's name for a Project's exports is set (`src/components/canvas/ExportSection.vue`, `src/components/project/EditableLine.vue`)

One name per Project (ADR 0060), so a Project made for someone else carries its own. It is information on the page, never a watermark ([printed-output.md](../../printed-output.md)).

## Look

A line under **Saves as** in the Export panel: a small label, the name and a pencil. With no name, the line's button reads "Your name" in place of the value.

## Behavior

- **The same name everywhere:** New Project's Maker's name, this line and the "by" cell on a Frame's margin (MarginSheet card) all edit it.
- The pencil, or the empty line, opens the field in place (TextField card, A name edited in place).
- Optional. An empty name prints nothing. It is saved at once and isn't an Undo step.
- **The device keeps a default** that fills it in new Projects (ADR 0110, ProjectsLibrary card).
