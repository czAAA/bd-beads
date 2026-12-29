# LayerSettings: the one section that sets a layer (`src/components/project/LayerSettings.vue`)

A layer is the Canvas or a Frame (ADR 0079). A new layer property is added here once and shows wherever the section is used: New Project, the Project panel's canvas section and a Starter's setup. A Frame sets the same things from its title block and its settings popover (MarginSheet card).

## Look

In the panel's density, its field labels in `control`, `ink`, none with an icon:

1. **Technique:** a PanelPicker of every Technique, or of those a Custom frame's shape supports.
2. **One Stepper per setting the Technique describes,** such as Drop, with its help behind an Info button. The words come from the setting, never from code for one Technique.
3. **Bead:** its heading, then the BeadPicker.
4. **Background:** its heading, then the picker (CanvasBackground card).

**What it leaves out:** New Project has no Background, as a Project starts on the device's last pick. A Starter's setup has none either, nor a setting that doesn't change its shape. New Project alone explains Technique and Bead with an Info button, for a stranger to the words.

## Behavior

- **The Canvas's never wait:** they change with a Frame and with Row progress started, as Row progress belongs to the Frame. A change that leaves a Frame on another Technique or Bead says so in a toast (Message card).
- **What is woven is undone:** a Technique, a setting and a Bead are each one Undo step. **How it looks is not:** a Background is saved with the Project, and Undo leaves it.
- **Folded summary:** the layer's Technique and Bead.

## Accessibility

Bead and Background are groups named by their headings.
