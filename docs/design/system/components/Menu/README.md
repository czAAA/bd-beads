# Menu: a popup list anchored under its button, and the Tooltip (`MenuButton`, `AppMenuItem` and `AppTooltip` in `src/components/ui/`)

The panels under the strip's Menu and Project buttons are the MenuPanel and ProjectPanel cards.

## Look

- **List:** `overlay-fill`, an `overlay-line` edge, `radius-md`, `elevation-3`, `space-4` under its button. Items are `menu-item-height`, icon and label; the first and last one's outer corners run parallel to the list's.
- **One of a set** (a chosen item) has a check in the icon's place, and the others keep the space, so the labels line up.
- **An on/off item** keeps its icon and, while on, has a check in `accent-strong` after its label.
- **Tooltip:** a solid bubble, `--tooltip-fill`, a `line-soft` edge, `radius-sm`, `elevation-3`, wrapping at `--tooltip-max-width`. It holds the **name**, its **key** as a chip, an optional **body**, and optional small lines in `--tooltip-muted`. Of a disabled control it holds the name and the reason, with no key.

## Behavior

- **Menu:** Enter, Space or ↓ opens it on its first item, ↑ on its last. Arrows go round, Home and End go to the ends, Escape and a choice give focus back to the button, Tab closes it.
- **Tooltip:** opens after a short hover, at once on keyboard focus, and on a long press on touch ([responsive.md](../../responsive.md#input-not-width)). After a press it doesn't show again until the pointer leaves. It takes the other side of its control where its own has no room, and stays off the screen's edge.

## Accessibility

`role="menu"` with `menuitem`s, or `menuitemcheckbox` for an on/off item; a chosen item is `aria-current`. A disabled item keeps its Tooltip with the reason, and the arrows skip it.
