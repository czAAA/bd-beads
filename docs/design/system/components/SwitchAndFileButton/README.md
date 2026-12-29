# SwitchAndFileButton: on or off, and picking a file (`src/components/ui/AppSwitch.vue`, `src/components/ui/form/FileButton.vue`)

## Switch

For a setting that acts at once. A tick read later is a Checkbox.

- **Look:** a pill track in `switch-off`, `accent` when on, with a round knob. Its label stands at the left, and in a panel the whole row is its target (MenuPanel card).
- **Forced colors:** the system would paint track and knob alike, so the Switch keeps system colors of its own, and its shape.
- **Accessibility:** `role="switch"`. Disabled, it stays focusable and its Tooltip says why.

## FileButton

Opens the system's file picker.

- **Look:** a dashed edge says "a file goes here", and a file can be dropped on it with a mouse. `accent` where it is the page's next action. The small one has a solid edge, for a row or a bar.
- **`secondary`** is no drop target, so it looks like the secondary button beside it.
- **Its limits** are written under it, and so is the reason when it is off.
