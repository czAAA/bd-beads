# BeadPicker: the one way to choose a Bead (`src/components/project/BeadSection.vue`)

## Look

Three PanelPicker buttons on one row, **Brand**, **Type** (the Form factor) and **Size**, each showing the current choice and opening its own menu (MenuPanel card). No summary and no Change button. Where there is room for words over them, each has a small label.

## Behavior

- **Each menu lists only what exists.** A Brand or Type that leaves the size without a match takes the nearest size.
- **On a layer a pick only asks:** Replace bead? opens (ConfirmDialogs card), and the pickers keep showing the layer's own Bead until it is confirmed. Where nothing is made yet (New Project, a Starter, Convert image) it applies at once.
- **A Bead saved with other sizes than the catalog's** is listed first in the size menu, marked "(as saved)", with the catalog's Bead beside it. New Project, a Starter and Convert image offer only the catalog's.
- **Where the Bead can't change,** the three are off with the reason in their Tooltip.

## Accessibility

One named group; each button is named with its step and then its choice.
