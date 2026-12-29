# Button: every clickable action (`AppButton`, `IconButton`, `InfoTooltipButton` and `InfoDialogButton` in `src/components/ui/`)

## Look

| Variant | Use |
|---|---|
| `primary` | The single most likely next action in a region: `accent`, `on-accent`. Never two side by side |
| `secondary` | The default: `button`, `button-line` |
| `in-box`, `toolbox`, `box` | The same inside a panel, a tool surface or a box, each with its own fill and edge |
| `accent-2` | The export buttons beside the primary one (ExportPanel card). Hover and press double the edge and keep the fill, so the label keeps its contrast |
| `text` | A quiet action: no fill or border |
| `link` | An action in a line of text or a list; `danger` for one that deletes |
| `danger` | The answer of a destructive question only |

- **Anatomy:** an optional leading icon, the label in `control`, an optional trailing icon. `sm` and `lg` step the height; `xl` and `2xl` are for the Homepage Welcome tile's way in alone.
- **On** (a toggle, or a button whose panel is open): `ink` fill, `canvas` text.
- **Icon button:** a square, or round, of the same variants. `plain` has no fill or edge, for rows and bars. `pill` is the Tool pill's tile (ToolPill card).

## States

- **Disabled** is `aria-disabled`: still hoverable, a click does nothing, and its Tooltip says why.
- **Working on what it was pressed for:** the Loading card's busy button.

## Behavior

- **An action's button** takes its name, icon, key, state and reason from the control registry (`src/composables/shell/controlRegistry.ts`), so it is the same wherever it is offered.
- **Tooltip:** an icon button's says its name. A labelled button has one only to say what the label doesn't.

## Info button

The plain `info` icon in `ink`, right after the words it explains, never at a row's far end: a step's title, a section's label or a control's.

- **Info tooltip button:** help read once, in a Tooltip above it, clear of the control. A section's long text uses the wider measure.
- **Info dialog button:** help too long for a Tooltip (Modal card, Info dialog).
- **Its name** says what it explains ("What Letters does", "Estimated size"), never a bare "Info".

## Accessibility

A button that opens a panel has `aria-expanded`, a toggle `aria-pressed`. An icon button always has a name.
