# NewPatternForm: the form that makes a new Project (`src/components/project/NewProjectForm.vue`)

A Subpanel of the Menu (MenuPanel card), which opens on it while the library is empty.

## Look

In order: **Name** and **Maker's name,** both optional; the Layer settings (LayerSettings card); **Create Project,** the one `primary` button; then, each after "or", **Convert image** with its limits under it, and **Pick a starter,** both `secondary`. No sentence on top: the panel's title says what it is.

## Behavior

- **Every field is preset** and can be changed later in the Project panel, where a change may ask; here it applies at once. Both layers of the new Project start from the same settings.
- **It asks for no size and no Background.** A Project opens on an open Canvas with no Frame (Frame card), on the device's last Background.
- **Name's placeholder** is the name an unnamed Project takes.
- **Convert image** opens its page on this form's names, Technique and Bead and keeps its own copy, so leaving it doesn't change the form (ConvertImage card).
- **Pick a starter** opens the gallery as the next Subpanel (StarterGallery card).
- **The first Project doesn't need the form:** the Homepage's Make your first Project makes one from these presets at once and opens on its Canvas with no panel open, so the Canvas is the first thing seen.
