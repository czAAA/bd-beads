# Checkbox: a tick that is read later (`src/components/ui/AppCheckbox.vue`)

For a choice that doesn't act at once, such as an Info dialog's "Don't show again" (Modal card). A setting that acts at once is a Switch (SwitchAndFileButton card).

## Look

- **Box:** `--checkbox-size`, `radius-xs`, a `line-strong` edge. Ticked: `accent` with the `check` icon in `on-accent`.
- **Label:** right of the box, in `control`; it wraps under itself, never under the box.

## States

- Hover puts `hover-fill` in an empty box.
- The focus ring stands outside the box and keeps its usual color, ticked too, as it lies on the dialog and not on the accent.
- Forced colors: `ButtonText` edge, `Highlight` when ticked.
- There is no disabled look: no Checkbox is ever off.

## Sizes and input

The whole row is the target, `touch-target` tall on touch.

## Accessibility

A native checkbox lies under the drawn box, so the label, Space and screen readers work as they always do.
