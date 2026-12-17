# Checkbox

A tick a person sets for themselves, beside its label, for a choice that is read later rather than acting at once (ticket 1388, `AppCheckbox`; first use: the Info dialog's "Don't show again", Modal card). A setting that acts at once is a Switch (SwitchAndFileButton card), never a Checkbox.

- **Box:** `--checkbox-size` (1.125rem) square, `radius-xs`, a `--checkbox-line` (1.5px) `line-strong` edge, no fill. **Ticked:** `accent` fill and edge, the `check` icon (Icons group) in `on-accent`, sized to the box less 2px each side.
- **Label:** right of the box, `space-8` apart, `type-control` `ink`, sentence case; it wraps under itself, never under the box (Russian "Больше не показывать" wraps in a narrow footer; the text fit checks allow it by `data-wrap-ok`).
- **Target:** the whole row, box and label, at least `touch-target` high on touch and 24px on a mouse; a press anywhere on it toggles the tick.
- **States:** hover `hover-fill` behind the box; focus the ring round the box, `space-2` outside it, `focus-width` `focus-ring` ticked or not (it lies on the dialog, not on the `accent` fill, so `focus-ring-on-accent` would vanish); disabled at 50% with the reason as its Tooltip (not built: no Checkbox is ever off yet). High contrast: a 2px edge; forced colors: `ButtonText` edge, `Highlight` fill with a `HighlightText` check when ticked.
- **Motion:** the fill and the check change over `duration-fast`, `ease-standard`; nothing scales.
- A native `<input type="checkbox">` under the drawn box, so the label, Space and screen readers work as they always do.

Hand-written from the converter-step-info design session (2026-12-17); static rendition.
