# ShortcutsHelp: every key and gesture the editor answers, as a Subpanel of the Menu (`src/components/shell/ShortcutsHelp.vue`)

Opened by the Menu's Keyboard shortcuts row, or by `?`, which opens the Menu straight on it and closes it again (MenuPanel card, Subpanels). It is no modal: it hangs over the Canvas with no scrim. Shown only when a keyboard is present; the Homepage has it too.

## Look

- **Width:** `--panel-width-wide`, the one Subpanel wider than its panel, because two even columns need the room.
- **First row:** Show key hints, a switch kept on the device, over a `line-soft` rule.
- **Groups:** no search field, and headings that never fold, in one order: tools, colors, edit, canvas, on a handle, row progress. A group whose keys need something first says so in one line under its heading.
- **Rows run in two equal columns, down the left first,** the left taking the larger half. Never balanced across groups and never reordered to fill a gap. The two columns are one grid, so a name that wraps moves its neighbour down with it.
- **A row:** the name (`body`, `ink`), then the keys in a fixed track (`--shortcut-keys-width`, which holds the widest chord on any keyboard), so every key in a column starts at the same place. The keys never wrap or drop under the name; the name wraps, and a word too long for a phone's track breaks.
- **Key chips:** `--kbd-height`, `meta-small`, `ink` on `elevated`, a `line-strong` edge with a heavier foot, `radius-xs`; more side padding for a word, a little air between arrows that share a chip.

## Behavior

- **Every row comes from the control registry** and its gestures list (ADR 0035), so nothing the editor answers is missing. A new gesture, or a key on a focused handle, is added there.
- **One chord a row.** An action with two ways is two rows, each named for its way. An action with several chords lists its main one; the others still work.
- Keys are written for the device's keyboard (`writing.md`, Voice). Key labels are the same in every language; names are translated.
- `?` has no row of its own: it is the chip in the header. The Canvas hint's gestures are listed here too, as screen readers don't hear that hint (RadialToolbox card).

## Sizes and input

- One column where two would each be under 22rem: an upright iPad mini, a phone.
- Rows are at least the panel's row height, larger on a coarse pointer.

## Accessibility

Each row's keys are also one spoken phrase; the chips are hidden from screen readers.
