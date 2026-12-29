# SegmentedControl: two or three choices that are always in view (`src/components/ui/form/SegmentedControl.vue`)

In a panel, a setting with three choices or more is a PanelPicker (MenuPanel card). The small size is for a toggle on a panel's row or a bar.

## Look

- One frame, `radius-md`, with the segments inset in it, `radius-sm`, the end ones' outer corners parallel to the frame's. An icon may stand before a label.
- **Chosen:** `ink` fill, `canvas` text.
- Words in Inter; values and units in DM Mono.
- Labels wrap to two lines, and every segment keeps the same height. A word wider than its share moves the segment to the next row; it is never cut or shrunk.

## States

Off as a whole, it is `faint`, the choice still showing, with the reason in the segments' Tooltips where they have one.

## Accessibility

`role="radiogroup"`, one Tab stop. ←/→ and Home and End choose; ↑/↓ are left to the panel around it.
