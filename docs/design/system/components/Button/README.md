# Button

Every clickable action in openbeads: primary, primary select, secondary, secondary in a box, text, link, icon, round icon and expand variants.

## When to use
- **Primary** (`bb-btn bb-btn--primary`): the single most likely next action in a region: New Pattern, Replace bead (as a select), Save Pattern, Row done, and the Project file (the Project panel's Save Project file, the Export panel's File button, and its Export Project file with no Frame, tickets 1343, 1363, 1373). `accent` fill and border, `on-accent` text; hover and pressed use `accent-hover`; disabled uses `accent-disabled-bg` / `accent-disabled-fg`. **Two primary buttons never sit next to each other.**
- **Secondary** (`bb-btn`): on the page (header). `button` fill, `button-line` border (in dark the button's only edge, so 3:1 on the box, ticket 0855), `ink` text; hover `surface` in light, `elevated` in dark.
- **Secondary in a box** (`bb-btn--in-box`): inside the save box and Saved Patterns: `elevated` fill, `line-strong` border (light) / `elevated` (dark). The Toolbox's own buttons (`bb-btn--toolbox`) use `panel-line` as border.
- **Accent 2** (`AppButton variant="accent-2"`, ticket 1121): the export buttons, PNG, PDF and File, side by side in the export rows (ExportPanel card). `accent-2-soft` fill, 1px `accent-2` border and `accent-2` label and icon; hover and press double the edge (`--accent-2-ring`) and keep the fill, so the label keeps its contrast. Never the one accent's yellow or orange: a panel's buttons that are not its single next action.
- **Text** (`bb-btn--text`): Import a file. No fill or border, padding 0 6, hover `surface`.
- **Link** (`bb-link`, `bb-link--danger`; `AppButton variant="link"`, ticket 331, which replaces `AppLink`): Remove line (`ink`), Delete all (`danger`). 14/20 500, 16px icon, gap 6.
- **Icon** (`bb-btn--icon`, 34 × 34, radius-md) and **round icon** (`bb-btn--round`, radius-full): Keyboard shortcuts.
- **Tool tab** (`IconButton` `variant="tool"`, ticket 330): a 34px icon in a 56 × 72 cell, no fill or border, `muted`; selected is `accent-strong` with a 2px `accent-strong` underline (3px in High contrast), and an optional key badge (DM Mono 11px, `muted`, accent when selected) against the icon's top-right corner. It is a tab of the Tools group (ToolTabs card).
- **Expand** (`bb-expand`): 28 × 28, 1px `line-strong`, radius-full, 14px arrow. Opens an expandable panel (`IconButton`, round, with a Tooltip).
- **Danger fill** (`bb-btn--danger`): the confirm button of a destructive modal only.

## Anatomy
Height 34 (38 in the save box and Edit row, 32 in the Saved Patterns footer). Icon 15px, stroke 1.75, then the label (`control` role), 8px apart, padding 0 12, radius-md. Two sizes more, for the Homepage Welcome tile's way in alone (ticket 1130): `2xl`, twice as tall as `lg` with its words only half again as big, so it stays calm: height 76 (`--control-height-2xl`), the label Inter 500 21 on 30 (`--type-control-2xl`), a 22px icon 12px from it, padding 0 32, radius-xl (`.bb-btn--76`); and `xl`, half again as tall as `lg`: height 57 (`--control-height-xl`), Inter 500 18 on 26 (`--type-control-xl`), an 18px icon 10px from it, padding 0 24, radius-lg (`.bb-btn--57`). Focus: the `focus-ring` outline, 2px, inside the edge (`--focus-offset`).

## Labelled button
One component covers every labelled button (ticket 331, ADR 0035), the Link included: an optional leading icon, the label, an optional trailing icon. It shows a Tooltip only when given one, and then only a sentence the label doesn't already say ("Start an empty Canvas."), or from a control-registry action, which supplies its label, key chip, enabled state and, when disabled, the reason. A disabled button is `aria-disabled`, still hoverable and focusable, a click does nothing, and its Tooltip says why.

## Icon button
One component covers every icon-only control (ticket 330, ADR 0035): the Tool tab, plain (the canvas strip), in-box, toolbox, box, round and the sheet close. It shows a Tooltip only when given one (a name, an optional body, the key chip), either explicitly or from a control-registry action, which also supplies its enabled state and, when disabled, the reason (`aria-disabled`, still hoverable, the reason in the Tooltip in place of the key chip).

## Info button
One trigger, two kinds (ticket 1388, approved 2026-12-17 as design 1A · Quiet glyph, not yet in the app: until 1388 lands the app has the one `InfoButton`, the Info tooltip button below).

- **The trigger (Info button)**, the same before a press whichever kind it is: the plain `info` icon at 16px in `ink`, in a `control-height-plain` (30px) box, no fill or edge, `radius-sm`; hover and press `hover-fill`, focus the ring. Its hit area grows, invisibly, to `touch-target` on touch (`pointer: coarse`) and stays the box on a mouse; the glyph never grows.
- **Info tooltip button** (today's `InfoButton`, renamed): opens a Tooltip with help read once. Every one of the app's 22 uses moves to this name and look.
- **Info dialog button**: opens an **Info dialog** (Modal card), help too long for a Tooltip: the converter's **Step info button** (ConvertImage card, Step info).
- **Placement**, always right after the words it explains, never at a row's far end: by a **step title** (the Step info button, on the title's line, `space-2` after it), by a **section label** (`space-4` after the lowercase label), by a **control** (`space-4` after the control's label).
- **A section's Tooltip** (an Info tooltip button by a section label whose text is also an Info dialog's entry) wraps at the wider measure `--tooltip-max-width-wide` (20rem), so a long entry gets wider before it gets taller; every other Tooltip keeps `--tooltip-max-width` (15rem). Its name is the section's label as it stands ("size").

The Info tooltip button (InfoButton, ticket 0651): the plain `info` icon at 16px, set right after a label, whose Tooltip holds the help the label would otherwise carry as a `meta-small` line under the control. Its accessible name names what it explains ("What Letters does", "What the lowest quality is for", "Estimated size"), never a bare "Info". Use it for help a person reads once (Letters, Export quality's hint and reduced note, Estimated size, a Technique setting's help such as Drop's); keep a line under the control when it says something that changes (a reason a control is off, a state). A click or tap opens its Tooltip above it, clear of the control it explains, and it stays until the next press anywhere, a press on the Info button included (ticket 0844), and a press elsewhere still does what it does: one tap on Pick a starter with Drop's note open closes the note and opens the Starter gallery (ticket 0955); a mouse also shows it on hover.

## What the consumer provides
The label (sentence case), an optional leading icon from the Icons group, and an accessible name for icon-only buttons.

Hand-written from DESIGN.md §5.1; static rendition.
